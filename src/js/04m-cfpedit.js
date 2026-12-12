/* =========================================================
   04m · Commissioner CFP override: the weekly CFP rankings and the Selection Day field, set by hand.
   Season › Rankings › CFP gets "Edit rankings" (any week the committee's rankings are out) and, once the field is picked
   (LG.cfp), "Edit field" until the first playoff game is played. Both editors open as a full-screen sheet over the hub
   (a compact title row, Cancel / Save, the list filling the rest): drag handles, ▲ / ▼, a "Move to #…" picker on the
   number, Remove and Add (rankings), Swap (field). Team names and the meta lines wrap or shrink, never cut. With
   Commissioner mode off the buttons explain how to turn it on. Every save is one Commissioner change (log kind f,
   before → after) with an undo payload, so 04l's Undo takes it back.
   State
     LG.cfpEd    {k:'season:week', com:[…]} the committee's own order for the release that was edited: the refill source
                 when a team is removed (stale, so ignored, once the next release replaces LG.cfpRank)
     LG.cfp.com  the committee's seeds before the first field edit · LG.cfp.ed  number of field edits
   A rankings save replaces LG.cfpRank (the Top 25 as edited, then everyone else in the committee's order), so the
   projection (04 projectCFP), the tiebreakers and next week's committee inertia follow it. A field save rewrites the
   seeds, byes, first-round hosts, cfpBowls and the scheduled CFP games in place (the very objects the week holds); a team
   swapped in hands its bowl game to the best team swapped out.
   ========================================================= */
CM_KIND.f='CFP';
const CFE={m:null,k:'',D:null,base:null,rm:null};
const CFE_ICO={grip:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8h10M7 12h10M7 16h10" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>',
  up:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 14.5 12 9l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dn:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9.5 12 15l5.5-5.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 7.5l9 9M16.5 7.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>',
  swap:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8.5h13l-3.5-3.5M19 15.5H6l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>'};
const cfeKey=L=>{L=L||LG;return L.season+':'+L.week};
const cfeQuiet=m=>Object.assign(new Error(m),{quiet:1});   /* an undo that is simply too late: no console noise (04l cmUndo) */
const cfeFBS=()=>LG.teams.filter(t=>!isFCS(t)).map(t=>t.id);
/* the committee's own order for this release (before any commissioner edit) */
function cfeCom(L){L=L||LG;const e=L.cfpEd;return e&&e.k===cfeKey(L)&&Array.isArray(e.com)&&e.com.length?e.com:(L.cfpRank||[]).slice()}
/* '' = the rankings can be edited; 'season' = the season is over; 'none' = no CFP rankings yet */
function cfeRankState(L){L=L||LG;if(L.phase!=='regular')return 'season';const c=ensureCFP(L);return c&&c.length?'':'none'}
/* '' = the field can be edited; 'none' = not picked yet; 'played' = a playoff game is final; 'live' = a game is in progress */
function cfeFieldState(L){L=L||LG;const c=L.cfp;if(!c||!Array.isArray(c.seeds)||!c.seeds.length)return 'none';
  const gs=[].concat(c.r1||[],c.qf||[],c.sf||[],c.final?[c.final]:[]);if(L.phase!=='regular'||L.champ!=null||gs.some(g=>g&&g.hs!=null))return 'played';
  return L.live?'live':''}
const cfeLockMsg=s=>({none:'The field is picked on Selection Day.',played:'A playoff game has been played, so the field is locked.',live:'Finish the game in progress first.',season:'The season is over: these rankings are final.'})[s]||'Not available right now.';
const CFE_CF={'Mountain West':'MWC','Conference USA':'C-USA','FBS Independents':'Independent','FCS Independents':'Independent'};
const cfeCf=t=>{const n=confName(t.conf);return CFE_CF[n]||n};
/* a meta line: pieces joined by ' · ' that wrap between pieces, never inside one ("Big Ten" stays together) */
const cfeMeta=(...a)=>a.filter(Boolean).map(x=>`<span>${x}</span>`).join(' · ');
/* shrink text that still overflows its box after wrapping (one long word in a narrow column), so nothing is ever cut;
   watch: refit whenever the box changes size (logos arriving, a rotation), through one ResizeObserver per render */
function cfeFitOne(e){const min=+e.dataset.fit||9;e.style.fontSize='';let f=parseFloat(getComputedStyle(e).fontSize)||14,n=0;
  while(e.scrollWidth>e.clientWidth+1&&f>min&&n++<24){f-=.5;e.style.fontSize=f+'px'}}
let CFE_RO=null;
function cfeFit(root,sel,min,watch){if(!root)return;root.querySelectorAll(sel).forEach(e=>{e.dataset.fit=min||9;cfeFitOne(e);if(watch&&CFE_RO)CFE_RO.observe(e)})}
/* brackets on the Playoff tab, the CFP board and the reveal: long names shrink to fit their cell */
function cfeFitBrackets(root){root=root||document;if(CFE_RO)CFE_RO.disconnect();CFE_RO=typeof ResizeObserver==='function'?new ResizeObserver(es=>es.forEach(x=>{if(x.target.isConnected)cfeFitOne(x.target)})):null;
  cfeFit(root,'.bracket2 .bt .nm',9,true);cfeFit(root,'.cfb-t b',10,true);
  if(document.fonts&&document.fonts.status==='loading')document.fonts.ready.then(()=>root.querySelectorAll('[data-fit]').forEach(e=>{if(e.isConnected)cfeFitOne(e)}))}
/* a font cut first used on this screen arrives after the fit (wider text, same box): refit everything fitted */
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',()=>document.querySelectorAll('[data-fit]').forEach(e=>{if(e.isConnected)cfeFitOne(e)}));
const cfeEdited=()=>!!((LG.cfpEd&&LG.cfpEd.k===cfeKey())||(LG.cfp&&LG.cfp.ed));

/* the postseason games held by object in two places (LG.cfp.r1 … and the week's list) are copies after a save reload:
   point the bracket back at the week's own objects, so results reach it (called from Saves.load and before an edit) */
function cfpRelink(L){
  if(!L||!Array.isArray(L.weeks))return L;
  for(const key of ['cfp','fcsp']){const c=L[key];if(!c)continue;const pool=[];
    for(let w=L.R||0;w<L.weeks.length;w++){const W=L.weeks[w];if(W&&Array.isArray(W.games))for(const g of W.games)if(g&&g[key])pool.push(g)}
    const fix=g=>{if(!g||pool.includes(g))return g;return pool.find(x=>x.h===g.h&&x.a===g.a&&x.tag===g.tag)||g};
    for(const k of ['r1','r2','qf','sf'])if(Array.isArray(c[k]))c[k]=c[k].map(fix);
    if(c.final)c.final=fix(c.final)}
  return L}
/* after the seeds change: first-round pairings, hosts and tags (and a 4-team field's semifinals once scheduled) */
function cfpRebuild(L){
  cfpRelink(L);const c=L.cfp,s=c.seeds,N=c.n||12;
  const R1=N===16?[0,1,2,3,4,5,6,7].map(j=>[j,15-j]):N===4?[]:[0,1,2,3].map(j=>[4+j,11-j]);
  (c.r1||[]).forEach((g,j)=>{if(!g||g.hs!=null||!R1[j])return;const [x,y]=R1[j];g.h=s[x];g.a=s[y];g.neutral=false;g.tag=`CFP First Round · #${x+1} vs #${y+1}`;delete g.pre;delete g.ko;delete g.tz;delete g.site;delete g.sl});
  if(N===4)(c.sf||[]).forEach((g,k)=>{if(!g||g.hs!=null)return;const [a,b]=k?[1,2]:[0,3];g.h=s[a];g.a=s[b];delete g.pre})}
/* the bowl game a team still has to play this postseason */
function cfeBowlOf(L,id){for(let w=Math.max(L.R||0,L.week);w<L.weeks.length;w++){const W=L.weeks[w];if(!W||!W.games)continue;const g=W.games.find(g=>g.bowl&&g.hs==null&&(g.h===id||g.a===id));if(g)return {g,wi:w,id}}return null}
const cfeTier=g=>{const b=LG.kind==='ncaa'&&typeof BOWLS26!=='undefined'?BOWLS26[g.bi]:null;return b&&Number.isFinite(b[5])?b[5]*100+(g.bi|0):900+(g.bi|0)};
/* teams whose spot changed: all of them when few; otherwise only those outside the longest run kept in order (the ones
   actually moved, not the ones that slid a spot to make room) */
function cfeMoved(a,b){
  const both=b.filter(id=>a.includes(id)),ch=both.filter(id=>a.indexOf(id)!==b.indexOf(id));if(ch.length<=6)return ch;
  const pos=both.map(id=>a.indexOf(id)),n=pos.length,len=Array(n).fill(1),prv=Array(n).fill(-1);let best=0;
  for(let i=0;i<n;i++){for(let j=0;j<i;j++)if(pos[j]<pos[i]&&len[j]+1>len[i]){len[i]=len[j]+1;prv[i]=j}if(len[i]>len[best])best=i}
  const keep=new Set();for(let i=best;i>=0;i=prv[i])keep.add(both[i]);return ch.filter(id=>!keep.has(id))}

/* ---------- weekly rankings ---------- */
function cfpRankSave(D){
  const L=LG,st=cfeRankState(L);if(st)return cfeLockMsg(st);
  const fbs=new Set(cfeFBS()),n=Math.min(25,fbs.size);
  if(!Array.isArray(D)||D.length!==n||new Set(D).size!==n||D.some(id=>!fbs.has(id)))return `The Top 25 needs ${n} different FBS teams.`;
  const old=L.cfpRank.slice(),before=old.slice(0,25),k=cfeKey(L);if(before.join()===D.join())return 'Nothing has changed yet.';
  const com=cfeCom(L),full=D.concat(com.filter(id=>!D.includes(id)));for(const id of old)if(!full.includes(id))full.push(id);
  const at=(arr,id)=>{const i=arr.indexOf(id);return i<0?null:i+1},f=p=>p==null?'Unranked':p<=25?'#'+p:`Unranked (#${p})`,wk=cfpData()?cfpData().label:cmWk(),rows=[];
  for(const id of cfeMoved(before,D))rows.push([`CFP rankings · ${wk} · ${T(id).city}`,f(at(old,id)),f(at(full,id))]);
  for(const id of D)if(!before.includes(id))rows.push([`CFP rankings · ${wk} · ${T(id).city} (added)`,f(at(old,id)),f(at(full,id))]);
  for(const id of before)if(!D.includes(id))rows.push([`CFP rankings · ${wk} · ${T(id).city} (removed)`,f(at(old,id)),f(at(full,id))]);
  const ed=L.cfpEd?JSON.parse(JSON.stringify(L.cfpEd)):null;
  if(!L.cfpEd||L.cfpEd.k!==k)L.cfpEd={k,com:old.slice()};
  L.cfpRank=full;cmCommit('f',rows,{op:'cfpr',k,rank:old,ed});return ''}

/* ---------- the field ---------- */
function cfeWarns(D){const c=LG.cfp;return (c&&c.auto||[]).filter(id=>!D.includes(id)).map(id=>{const t=T(id);return `${t.city} won the ${confName(t.conf)} (automatic bid)`})}
function cfpFieldSave(D){
  const L=LG,c=L.cfp,st=cfeFieldState(L);if(st)return cfeLockMsg(st);
  const N=c.n||12,fbs=new Set(cfeFBS());
  if(!Array.isArray(D)||D.length!==N||new Set(D).size!==N||D.some(id=>!fbs.has(id)))return `The field needs ${N} different FBS teams.`;
  cfpRelink(L);const old=c.seeds.slice();if(old.join()===D.join())return 'Nothing has changed yet.';
  const IN=D.filter(id=>!old.includes(id)),OUT=old.filter(id=>!D.includes(id)),ord=selOrder(L),rk=id=>{const i=ord.indexOf(id);return i<0?999:i};
  /* bowls: each team coming in gives its bowl game to a team going out (the best-ranked one takes the best bowl) */
  const vac=IN.map(id=>cfeBowlOf(L,id)).filter(Boolean).sort((a,b)=>cfeTier(a.g)-cfeTier(b.g)),outs=OUT.slice().sort((a,b)=>rk(a)-rk(b)),bw=[];
  vac.forEach((v,i)=>{const to=outs[i];if(to!=null)bw.push([v.wi,v.g.tag,v.g.h===v.id?'h':'a',v.id,to])});
  const ob=c.bw||cfpBowls(L,old),nb=cfpBowls(L,D),rows=[],ab=id=>T(id).abbr,sd=(arr,id)=>arr.indexOf(id)+1,cr=id=>{const i=ord.indexOf(id);return i<0?'unranked':'CFP #'+(i+1)};
  for(const id of cfeMoved(old,D))rows.push([`CFP field · seed · ${T(id).city}`,'#'+sd(old,id),'#'+sd(D,id)]);
  for(const id of IN)rows.push([`CFP field · ${T(id).city} (in)`,`Out (${cr(id)})`,'Seed #'+sd(D,id)]);
  for(const id of OUT)rows.push([`CFP field · ${T(id).city} (out)`,'Seed #'+sd(old,id),'Out']);
  for(const id of (c.auto||[]))if(old.includes(id)&&!D.includes(id))rows.push([`CFP field · automatic bid · ${T(id).city} (${confName(T(id).conf)} champion)`,'In the field','Left out']);
  if(N===12){const b0=old.slice(0,4).map(ab).join(', '),b1=D.slice(0,4).map(ab).join(', ');if(b0!==b1)rows.push(['CFP field · byes (seeds 1–4)',b0,b1])}
  if(N!==4){const h=s=>(N===16?s.slice(0,8):s.slice(4,8)).map(ab).join(', '),h0=h(old),h1=h(D);if(h0!==h1)rows.push([`CFP field · first-round hosts (seeds ${N===16?'1–8':'5–8'})`,h0,h1])}
  (nb.qf||[]).forEach((q,k)=>{const was=(ob.qf||[]).findIndex(x=>x.n===q.n);if(N===12&&(was<0?null:old[was])!==D[k])rows.push([`CFP field · ${q.n} (quarterfinal)`,was<0?'—':ab(old[was]),ab(D[k])])});
  for(const [,tag,,from,to] of bw)rows.push([`Bowls · ${tag}`,T(from).city,T(to).city]);
  /* apply */
  for(const [wi,tag,side,from,to] of bw){const g=L.weeks[wi].games.find(g=>g.bowl&&g.tag===tag&&g[side]===from);if(g)g[side]=to}
  for(const id of IN)L.teams[id].playoffApps=(L.teams[id].playoffApps||0)+1;for(const id of OUT)L.teams[id].playoffApps=Math.max(0,(L.teams[id].playoffApps||0)-1);
  const com0=!c.com,ed0=c.ed||0;if(com0)c.com=old.slice();c.ed=ed0+1;c.seeds=D.slice();c.bw=nb;cfpRebuild(L);
  cmCommit('f',rows,{op:'cfpf',seeds:old,bw,IN,OUT,com0,ed0});return ''}
CM_UNDO.cfpr=u=>{const L=LG;if(u.k!==cfeKey(L)||cfeRankState(L))throw cfeQuiet('a newer release replaced these rankings');L.cfpRank=u.rank.slice();if(u.ed)L.cfpEd=u.ed;else delete L.cfpEd};
CM_UNDO.cfpf=u=>{const L=LG,c=L.cfp;if(!c||u.s!==L.season||cfeFieldState(L))throw cfeQuiet('the playoff has started');cfpRelink(L);
  const back=u.bw.map(([wi,tag,side,from,to])=>{const W=L.weeks[wi],g=W&&W.games.find(g=>g.bowl&&g.tag===tag&&g[side]===to);if(!g||g.hs!=null)throw cfeQuiet('that bowl game is played');return [g,side,from]});
  for(const [g,side,from] of back)g[side]=from;
  for(const id of u.IN)L.teams[id].playoffApps=Math.max(0,(L.teams[id].playoffApps||0)-1);for(const id of u.OUT)L.teams[id].playoffApps=(L.teams[id].playoffApps||0)+1;
  c.seeds=u.seeds.slice();c.bw=cfpBowls(L,c.seeds);if(u.com0)delete c.com;if(u.ed0)c.ed=u.ed0;else delete c.ed;cfpRebuild(L)};

/* ---------- opening, the bar on the board and on the bracket ---------- */
function cfeNeedOn(m){
  openModal(`<div class="cm-conf"><div class="eyebrow">Commissioner mode is off</div><div class="h2">${m==='field'?'Edit the playoff field':'Edit the CFP rankings'}</div>
    <p class="note">${m==='field'?'Reordering the seeds and swapping teams in or out of the field':'Moving, adding and removing teams in the CFP Top 25'} is a commissioner tool. Turn on <b>Commissioner mode</b> in Settings › Commissioner, then come back to this board.</p>
    <p class="note">Every change goes into the Commissioner log with before → after, and Undo takes back the last one.</p>
    <div class="btns cta"><button class="btn" id="cfeSet">Open Settings</button><button class="btn ghost" id="cfeNo">Not now</button></div></div>`);
  on('cfeNo',closeModal);on('cfeSet',()=>{closeModal();showHub('settings');setTimeout(()=>{const e=document.querySelector('#cmModeSw');if(e)e.scrollIntoView({block:'center'})},60)})}
function cfeOpen(m){
  if(!cmOn()){cfeNeedOn(m);return}
  if(m==='rank'){const s=cfeRankState();if(s){toast(s==='none'?'The first CFP rankings are not out yet':cfeLockMsg(s));return}
    CFE.D=LG.cfpRank.slice(0,25);CFE.rm=new Set()}
  else{const s=cfeFieldState();if(s){toast(cfeLockMsg(s));return}CFE.D=LG.cfp.seeds.slice()}
  RANK_MODE='cfp';if(typeof cfpClose==='function'&&$('#cfpShow'))cfpClose(true);if(closeModal&&!$('#modal').hidden)closeModal();
  if(TAB!=='rankings')showHub('rankings');else rerender();   /* the board under the sheet, so Cancel and Save land on it */
  CFE.m=m;CFE.k=cfeKey()+m;CFE.base=CFE.D.slice();cfeMount();const b=$('#cfeBody');if(b)b.scrollTop=0}
function cfeActive(){
  if(!CFE.m)return false;const ok=cmOn()&&CFE.k===cfeKey()+CFE.m&&(CFE.m==='rank'?!cfeRankState():!cfeFieldState())&&!!$('#cfe');if(!ok)cfeClose();return ok}
/* the sheet: built once per open, its content redrawn after every move (the list keeps its scroll position) */
function cfeMount(){
  let el=$('#cfe');if(!el){el=document.createElement('section');el.id='cfe';el.className='cfe cfes';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');$('#hub').appendChild(el);
    try{if(!PAD_LAYERS.includes('#cfe'))PAD_LAYERS.splice(Math.max(0,PAD_LAYERS.indexOf('#hub')),0,'#cfe')}catch(e){}}   /* controllers: the sheet is a menu layer (06b) */
  el.dataset.m=CFE.m;el.setAttribute('aria-label',CFE.m==='rank'?'Edit the CFP rankings':'Edit the playoff field');
  const b0=$('#cfeBody'),y=b0?b0.scrollTop:0;el.innerHTML=cfeHTML();cfeBind();const b=$('#cfeBody');if(b)b.scrollTop=y;cfeFit(el,'.cfe-t b',11)}
function cfeClose(){CFE.m=null;const el=$('#cfe');if(el)el.remove()}
function cfeBar(noRank){
  if(LG.phase!=='regular')return '';const on=cmOn(),r=!noRank&&!cfeRankState(),fs=cfeFieldState(),u=on&&LG.cm&&LG.cm.u,cu=u&&/^cfp/.test(u.op||'');
  let h='';
  if(r)h+=`<button class="btn sm ghost" id="cfeRank">${CM_ICO.edit}<span>Edit rankings</span></button>`;
  if(fs===''||fs==='live')h+=`<button class="btn sm" id="cfeField">${CM_ICO.edit}<span>Edit field</span></button>`;
  else if(fs==='played'&&on)h+=`<span class="note cfe-lk">Field locked: the playoff has started</span>`;
  if(cu)h+=`<button class="btn sm ghost" id="cfeUndo">${CM_ICO.undo}<span>Undo</span></button>`;
  if(cfeEdited())h+=`<span class="tag cm-flag">Commissioner edit</span>`;
  return h?`<div class="cfe-bar">${h}</div>`:''}
function cfeBindBar(){
  on('cfeRank',()=>cfeOpen('rank'));on('cfeField',()=>cfeOpen('field'));
  on('cfeUndo',()=>{const e=cmUndo();toast(e||'Undone');rerender()})}
/* the bracket (Season › Playoff): Edit field, and a line when the commissioner set the field */
function cfePlayoffBar(){if(!LG.cfp)return '';const b=cfeBar(true);return b?`<div class="cfe-pbar">${b}</div>`:''}
const cfeNote=()=>LG.cfp&&LG.cfp.ed?' <b>Commissioner edit:</b> the field, the seeds and the matchups were set by hand.':'';

/* ---------- the editors ---------- */
function cfeRow(id,i,n,rank,ctx){
  const t=T(id),cp=ctx.cpos[id],ch=ctx.base[i]!==id,N=n;
  let sub;
  if(rank){const moved=cp&&cp!==i+1?`<em title="The committee had it at #${cp}">from #${cp}</em>`:!cp?'<em>added</em>':'';sub=cfeMeta(moved,recStr(t),esc(cfeCf(t)))}
  else{const tg=[];   /* byes read from the gold seed numbers, as on the board */
    if(ctx.auto.has(id))tg.push('<i class="cfe-tg au">Auto bid</i>');if(!ctx.base.includes(id))tg.push('<i class="cfe-tg nw">New</i>');
    sub=tg.join('')+cfeMeta(recStr(t),ctx.rpos[id]?'CFP #'+ctx.rpos[id]:'unranked',esc(cfeCf(t)))}
  const opts=Array.from({length:n},(_,k)=>`<option value="${k}"${k===i?' selected':''}>${rank?'#'+(k+1):'Seed '+(k+1)}</option>`).join('');
  return `<div class="cfe-r${ch?' ch':''}${!rank&&N===12&&i<4?' bye':''}" role="listitem" data-id="${id}" style="--c1:${t.c1}">`
    +`<button type="button" class="cfe-h" aria-label="Drag ${esc(t.city)} to a new spot">${CFE_ICO.grip}</button>`
    +`<label class="cfe-n"><b>${i+1}</b><select data-mv="${i}" aria-label="Move ${esc(t.city)} to ${rank?'#…':'seed…'}">${opts}</select></label>`
    +`<span class="cfe-m">${cfpMark(t,30)}</span><span class="cfe-t">${cfpNm(t)}<small>${sub}</small></span>`
    +`<button type="button" class="cfe-b" data-up="${i}" aria-label="Move ${esc(t.city)} up"${i?'':' disabled'}>${CFE_ICO.up}</button>`
    +`<button type="button" class="cfe-b" data-dn="${i}" aria-label="Move ${esc(t.city)} down"${i<n-1?'':' disabled'}>${CFE_ICO.dn}</button>`
    +(rank?`<button type="button" class="cfe-b cfe-x" data-rm="${i}" aria-label="Remove ${esc(t.city)} from the Top 25">${CFE_ICO.x}</button>`
      :`<button type="button" class="cfe-b cfe-sw" data-sw="${i}" aria-label="Swap ${esc(t.city)} out of the field">${CFE_ICO.swap}</button>`)+`</div>`}
function cfeHTML(){
  const rank=CFE.m==='rank',D=CFE.D,n=D.length,d=cfpData(),N=rank?n:(LG.cfp.n||12);
  const cpos={},rpos={};if(rank)cfeCom().forEach((id,i)=>cpos[id]=i+1);selOrder(LG).forEach((id,i)=>rpos[id]=i+1);
  const ctx={cpos,rpos,base:CFE.base,auto:new Set(LG.cfp&&LG.cfp.auto||[])},dirty=D.join()!==CFE.base.join();
  const w=rank?[]:cfeWarns(D);
  const warn=w.length?`<div class="cfe-warn" role="alert"><b>${w.length>1?'Conference champions are left out':'A conference champion is left out'}</b><span>${w.map(esc).join('. ')}. You can still save this field.</span></div>`:'';
  const help=rank?`Drag a handle, tap ▲ ▼, or tap a number to move a team. Remove sends a team out; the committee’s next team moves up to #25.${LG.cfp?' The field is set, so this changes the final rankings only.':' The projected field follows.'}`
    :`Reorder seeds 1–${N} or swap teams in and out.${N===12?' Gold seeds 1–4 get byes; 5–8 host the first round.':N===16?' Seeds 1–8 host the first round.':''} Games and bowls follow on save.`;
  const rows=D.map((id,i)=>cfeRow(id,i,n,rank,ctx)).join('');
  let more='';
  if(rank)more=`<div class="cfe-add"><button class="btn sm ghost" id="cfeAdd">${CFE_ICO.plus}<span>Add a team from outside the 25</span></button></div>`;
  else{const out=selOrder(LG).filter(id=>!D.includes(id)).slice(0,6);
    more=`<div class="cfe-outs"><div class="cfe-oh">First teams out<small>Swap one in for any seed, or search every FBS team.</small></div>${out.map(id=>{const t=T(id);
      return `<div class="cfe-o" style="--c1:${t.c1}"><b class="cfe-on">${rpos[id]||''}</b><span class="cfe-m">${cfpMark(t,30)}</span><span class="cfe-t">${cfpNm(t)}<small>${ctx.auto.has(id)?'<i class="cfe-tg au">Auto bid</i>':''}${cfeMeta(recStr(t),esc(cfeCf(t)))}</small></span><button type="button" class="btn sm ghost" data-in="${id}" aria-label="Swap ${esc(t.city)} into the field">${CFE_ICO.swap}<span>Swap in</span></button></div>`}).join('')}
      <div class="cfe-add"><button class="btn sm ghost" id="cfeFind">Search all FBS teams</button></div></div>`}
  return `<div class="cfe-top"><div class="cfe-hd"><div class="eyebrow">Commissioner · ${rank?esc(d?d.label:'This week')+' CFP rankings':'Selection Day'}</div><div class="h2">${rank?'Edit the Top 25':`Edit the ${N}-team field`}</div></div></div>
    <div class="cfe-acts"><span class="cfe-st${dirty?' on':''}">${dirty?'Unsaved changes':'No changes yet'}</span><button type="button" class="btn ghost" id="cfeX">Cancel</button><button type="button" class="btn" id="cfeSave"${dirty?'':' disabled'}>${rank?'Save rankings':'Save field'}</button></div>
    <div class="cfe-body" id="cfeBody"><p class="note cfe-help">${help}</p>${warn}<div class="cfe-list" id="cfeList" role="list">${rows}</div>${more}</div>`}
/* a team picker sheet with a search box */
function cfePick(o){
  const draw=q=>{q=String(q||'').trim().toLowerCase();const ids=o.ids().filter(id=>{const t=T(id);return !q||(t.city+' '+t.name+' '+t.abbr).toLowerCase().includes(q)}).slice(0,40);
    return ids.map(id=>{const t=T(id);return `<button type="button" class="lrow cm-row cfe-pk" data-pk="${id}"><span class="l">${badge(t,'sm')}<span><b>${esc(t.city)}</b><br><small class="note">${o.sub(id)}</small></span></span><span class="cfe-go">${esc(o.go)}</span></button>`}).join('')||'<p class="note">No teams match.</p>'};
  openModal(`<div class="cm-ed cfe-pick" id="cfePick"><div class="eyebrow">${esc(o.eyebrow)}</div><div class="h2">${esc(o.title)}</div><p class="note">${o.note}</p>
    ${o.search===false?'':`<div class="cm-q"><input type="search" id="cfePQ" placeholder="Search FBS teams" autocomplete="off" enterkeyhint="search" aria-label="Search teams"></div>`}
    <div class="list cm-list" id="cfePL">${draw('')}</div><div class="btns cta"><button type="button" class="btn ghost" id="cfePX">Cancel</button></div></div>`,true);
  const L=$('#cfePL'),q=$('#cfePQ');if(q)q.oninput=()=>{L.innerHTML=draw(q.value)};
  L.onclick=e=>{const b=e.target.closest('[data-pk]');if(b){closeModal();o.pick(+b.dataset.pk)}};on('cfePX',closeModal)}
function cfeRedraw(){if($('#cfe'))cfeMount()}
const cfeRecSub=id=>{const ord=selOrder(LG),i=ord.indexOf(id),t=T(id);return cfeMeta(i<0?'Unranked':'CFP #'+(i+1),recStr(t),esc(cfeCf(t)))};
function cfeRemove(i){const D=CFE.D,[x]=D.splice(i,1);CFE.rm.add(x);const nx=cfeCom().find(id=>!D.includes(id)&&!CFE.rm.has(id)&&!isFCS(T(id)));if(nx!=null)D.push(nx);
  toast(`${T(x).city} out of the Top 25${nx!=null?` · ${T(nx).city} moves up to #25`:''}`)}
function cfeAddTeam(id){const D=CFE.D;if(D.includes(id))return;if(D.length>=Math.min(25,cfeFBS().length))D.pop();D.push(id);CFE.rm.delete(id);toast(`${T(id).city} added at #${D.length}`)}
function cfeSwap(k,id){const D=CFE.D,old=D[k];if(D.includes(id)||old==null)return;D[k]=id;toast(`${T(id).city} in at seed ${k+1} · ${T(old).city} out`)}
function cfeSeedPick(id){const t=T(id);cfePick({eyebrow:'Swap in '+t.city,title:'Which seed does it replace?',note:`${esc(t.city)} takes that seed; the team in it leaves the field.`,go:'Replace',search:false,
  ids:()=>CFE.D.slice(),sub:sid=>cfeMeta('Seed '+(CFE.D.indexOf(sid)+1))+' · '+cfeRecSub(sid),pick:sid=>{cfeSwap(CFE.D.indexOf(sid),id);cfeRedraw()}})}
function cfeBind(){
  const el=$('#cfe');if(!el)return;const D=CFE.D,mv=(i,to)=>{if(to<0||to>=D.length||to===i)return;const [x]=D.splice(i,1);D.splice(to,0,x);cfeRedraw()};
  el.onclick=e=>{const b=e.target.closest('button[data-up],button[data-dn],button[data-rm],button[data-sw],button[data-in]');if(!b||b.disabled)return;const d=b.dataset;
    if(d.up!=null)mv(+d.up,+d.up-1);else if(d.dn!=null)mv(+d.dn,+d.dn+1);else if(d.rm!=null){cfeRemove(+d.rm);cfeRedraw()}
    else if(d.sw!=null){const k=+d.sw,t=T(D[k]);cfePick({eyebrow:`Seed ${k+1} · ${t.city}`,title:'Swap in a team',note:`Pick the team that takes seed ${k+1}. ${esc(t.city)} leaves the field.`,go:'Swap in',
      ids:()=>selOrder(LG).filter(id=>!CFE.D.includes(id)),sub:cfeRecSub,pick:id=>{cfeSwap(k,id);cfeRedraw()}})}
    else if(d.in!=null)cfeSeedPick(+d.in)};
  el.querySelectorAll('select[data-mv]').forEach(s=>s.onchange=()=>mv(+s.dataset.mv,+s.value));
  el.querySelectorAll('.cfe-h').forEach(h=>h.onpointerdown=e=>cfeDrag(h,e));
  on('cfeX',()=>{cfeClose();rerender()});
  on('cfeSave',()=>{const m=CFE.m,e=m==='rank'?cfpRankSave(D.slice()):cfpFieldSave(D.slice());if(e){toast(e);return}cfeClose();toast(m==='rank'?'CFP rankings saved · logged':'Playoff field saved · logged');rerender()});
  on('cfeAdd',()=>cfePick({eyebrow:'CFP rankings · add a team',title:'Add a team to the Top 25',note:'It comes in at #25 (the team there drops out). Move it up from there.',go:'Add',
    ids:()=>{const D0=CFE.D;return cfeCom().filter(id=>!D0.includes(id)&&!isFCS(T(id)))},sub:id=>{const i=cfeCom().indexOf(id),t=T(id);return cfeMeta('Committee #'+(i+1),recStr(t),esc(cfeCf(t)))},pick:id=>{cfeAddTeam(id);cfeRedraw()}}));
  on('cfeFind',()=>cfePick({eyebrow:'Selection Day · swap a team in',title:'Pick a team to bring in',note:'Next you pick the seed it replaces.',go:'Pick',
    ids:()=>selOrder(LG).filter(id=>!CFE.D.includes(id)),sub:cfeRecSub,pick:id=>cfeSeedPick(id)}))}
/* drag by the handle: the row follows the finger through the list (the list scrolls at the edges), dropped where let go */
function cfeDrag(h,e){
  if(e.button>0)return;e.preventDefault();const list=$('#cfeList'),row=h.closest('.cfe-r'),sc=$('#cfeBody');if(!list||!row||!sc)return;
  row.classList.add('drag');list.classList.add('dragging');let y=e.clientY,raf=0;
  const place=()=>{const sb=sc.getBoundingClientRect();if(y<sb.top+44)sc.scrollTop-=10;else if(y>sb.bottom-44)sc.scrollTop+=10;
    let before=null;for(const r of list.children){if(r===row)continue;const b=r.getBoundingClientRect();if(y<b.top+b.height/2){before=r;break}}
    if(before===null?row!==list.lastElementChild:before!==row.nextElementSibling){list.insertBefore(row,before);[...list.children].forEach((r,i)=>{const b=r.querySelector('.cfe-n b');if(b)b.textContent=i+1})}};
  const tick=()=>{place();raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);
  const mvF=ev=>{y=ev.clientY},up=()=>{cancelAnimationFrame(raf);window.removeEventListener('pointermove',mvF);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);
    place();row.classList.remove('drag');list.classList.remove('dragging');const ids=[...list.children].map(r=>+r.dataset.id);
    if(ids.length===CFE.D.length&&ids.every(id=>CFE.D.includes(id)))CFE.D.splice(0,CFE.D.length,...ids);cfeRedraw()};
  window.addEventListener('pointermove',mvF);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up)}

/* ---------- Commissioner › League: where the two editors live in the commissioner tools ---------- */
function cfeLeagueHTML(){
  const rs=cfeRankState(),fs=cfeFieldState();
  return `<section class="card set"><div class="h2">College Football Playoff</div>
     ${cmRow('CFP rankings',`<button class="btn sm ghost" id="cmCfpR"${rs?' disabled':''}>Edit rankings</button>`,rs==='none'?`The first rankings come out after Week ${cfpFrom(LG)}`:rs?'The season is over':'Reorder, add or remove teams in this week’s Top 25 (the projected field follows)')}
     ${cmRow('Playoff field',`<button class="btn sm ghost" id="cmCfpF"${fs?' disabled':''}>Edit field</button>`,fs==='none'?'Opens on Selection Day, once the field is picked':fs==='played'?'Locked: a playoff game has been played':fs==='live'?'Finish the game in progress first':'Reorder the seeds and swap teams in or out until the first playoff game')}</section>`}
function cfeLeagueBind(){on('cmCfpR',()=>cfeOpen('rank'));on('cmCfpF',()=>cfeOpen('field'))}
