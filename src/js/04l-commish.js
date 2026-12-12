/* =========================================================
   04l · Commissioner mode (step 8B): full control over the dynasty, the way a console dynasty's commissioner works.
   Settings › Commissioner turns it on (a one-time confirmation). The Commissioner hub is then a tab under More with six
   panels: Players · Teams · Schedule · Recruiting · League · Log.
   State, LG.cm (small; older saves simply don't have it until the first edit):
     log [[season, week label, kind, what, before, after, group], …] oldest first, capped at CM_MAX entries
         kind p player · t team · c coach · g game · r recruiting/portal · l league settings
     ed  {season: changes}   seasons with edits (History and the record books flag them; survives the log cap)
     u   the undo payload of the most recent change only: {g, s, op, …} holding just what reverts it
     cf  {teamId: conf}      commissioner conference moves in force (re-applied after the yearly 2026 alignment sync)
     mv  {teamId: conf}      moves waiting for next season (03 startNewSeason → cmSeason)
     n   change counter · ok the confirmation was accepted once
   Edits change the live objects in place: no roster or schedule copies; the log keeps before → after text.
   League rules live in LG.settings: commish, poN (4 | 12 | 16 playoff teams), ccg (false: no title games), portal
   (false: no transfer portal), noFire (true: nobody gets fired), injLg (false: no injuries anywhere).
   Forced results are g.pre scores, which the normal weekly flow (finishWeek, simUserGame) puts in the books, so records,
   standings, rankings and the playoff picture update exactly as after any other week.
   ========================================================= */
const CM_MAX=400;
/* rosters are 60-man (ROSTER_CAP) and imported ones arrive full, so commissioner moves may go up to 70; recruiting and walk-ons
   still fill only under 60, so a roster over the limit shrinks back as classes graduate */
const CM_CAP=ROSTER_CAP+10;
const CM_UI={v:'players',q:'',tm:-1,pos:'All',tq:'',tc:-1,st:null,rq:'',rpos:'All',rs:0,lk:'all',lmax:60,pq:''};
const CM_TABS=[['players','Players'],['teams','Teams'],['sched','Schedule'],['recruit','Recruiting'],['league','League'],['log','Log']];
const CM_KIND={p:'Player',t:'Team',c:'Coach',g:'Game',r:'Recruiting',l:'League'};
const CM_ICO={undo:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5 4.5 11 9 15.5M5 11h9.5a5 5 0 0 1 0 10H11" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  edit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5l4 4M4 20l1-4.5L15.5 5a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L8.5 19z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/></svg>'};
function cmOn(){return !!(typeof LG!=='undefined'&&LG&&LG.settings&&LG.settings.commish)}
function cmNoFire(L){L=L||LG;return !!(L&&L.settings&&L.settings.noFire)}
function cmPoN(L){L=L||LG;const n=L&&L.settings?+L.settings.poN:12;return n===4||n===16?n:12}
function cmState(L){L=L||LG;const c=L.cm||(L.cm={});c.log=c.log||[];c.ed=c.ed||{};c.cf=c.cf||{};c.mv=c.mv||{};c.n=c.n||0;if(c.u===undefined)c.u=null;return c}
const cmWk=L=>{L=L||LG;return L.phase==='offseason'?'Offseason':weekLabel(L)};
const cmS=v=>v==null||v===''?'—':String(v);
const cmHt=h=>`${Math.floor(h/12)}′${h%12}″`;
const cmPot=p=>Math.round((typeof p.pot==='number'?p.pot:typeof potOf==='function'?potOf(p):1)*100)/100;
/* History and the record books: a season with edits */
function cmFlag(s){const e=LG&&LG.cm&&LG.cm.ed;return e&&e[s]?'<span class="tag cm-flag" title="Commissioner edits this season">Commissioner edits</span>':''}
function cmMark(s){const e=LG&&LG.cm&&LG.cm.ed;return e&&e[s]?' <span class="cm-mk" title="Commissioner edits that season">· edited</span>':''}

/* one change = one group of log lines and the undo payload (only the newest change keeps one) */
function cmCommit(kind,rows,undo){
  if(!rows.length)return 0;const c=cmState(),g=++c.n,s=LG.season,w=cmWk();
  for(const [t,b,a] of rows)c.log.push([s,w,kind,String(t),cmS(b),cmS(a),g]);
  if(c.log.length>CM_MAX)c.log.splice(0,c.log.length-CM_MAX);
  c.ed[s]=(c.ed[s]||0)+1;c.u=undo?Object.assign({g,s},undo):null;invalidate();saveNow();
  if(typeof haptic==='function')try{haptic('success')}catch(e){}return g}
const cmSetF=(o,f)=>{for(const k in f){if(f[k]===null)delete o[k];else o[k]=f[k]}};
function cmFind(pid){for(const t of LG.teams){const p=t.roster.find(x=>x.id===pid);if(p)return {p,t}}return null}
function cmDco(t,pid){if(t.dco)for(const k in t.dco)t.dco[k]=t.dco[k].filter(x=>x!==pid)}
const cmEnc=p=>ATTR_KEYS.map(k=>String.fromCharCode(38+clamp(Math.round((p[k]||1)*10),10,50))).join('');
const cmDec=(p,s)=>ATTR_KEYS.forEach((k,i)=>{p[k]=(s.charCodeAt(i)-38)/10});
const CM_UNDO={
  pf(u){const f=cmFind(u.pid);if(!f)throw new Error('player gone');cmSetF(f.p,u.f)},
  tf(u){const t=LG.teams[u.tid];cmSetF(t,u.f||{});if(u.lf)cmSetF(LG,u.lf);if(u.snap)for(const p of t.roster)if(u.snap[p.id])cmDec(p,u.snap[p.id]);
    if(t.id===LG.user&&typeof applyTeamTheme==='function')applyTeamTheme(t);if(typeof UNI_VER!=='undefined')UNI_VER++},
  set(u){cmSetF(LG.settings,u.f)},
  mv(u){const f=cmFind(u.pid),from=LG.teams[u.from];if(!f||!from)throw new Error('player gone');f.t.roster=f.t.roster.filter(x=>x!==f.p);cmDco(f.t,f.p.id);
    f.p.num=u.num;if(u.tr===null)delete f.p.tr;else f.p.tr=u.tr;from.roster.push(f.p);if(u.cap&&!LG.captains.includes(f.p.id))LG.captains.push(f.p.id)},
  rel(u){const t=LG.teams[u.tid];if(!t.roster.some(x=>x.id===u.p.id))t.roster.push(u.p);if(u.cap&&!LG.captains.includes(u.p.id))LG.captains.push(u.p.id)},
  add(u){const t=LG.teams[u.tid];t.roster=t.roster.filter(x=>x.id!==u.pid);cmDco(t,u.pid)},
  co(u){const t=LG.teams[u.tid],s=t.id===LG.user?LG.staff:t.staff;s[u.role]=u.c;if(u.c&&LG.cfree)LG.cfree=LG.cfree.filter(x=>!(x.name===u.c.name&&x.age===u.c.age))},
  cf(u){const c=cmState();if(u.prev==null)delete c.mv[u.tid];else c.mv[u.tid]=u.prev},
  g(u){for(const [wi,id] of u.del||[]){const w=LG.weeks[wi];if(w)w.games=w.games.filter(g=>g.h!==id&&g.a!==id)}for(const [wi,g] of u.put||[])if(LG.weeks[wi])LG.weeks[wi].games.push(g)},
  rc(u){const R=LG.recruit,P=R&&R.p[u.i];if(!P)throw new Error('prospect gone');Object.assign(P,u.P);if(u.b)R.b=u.b},
  pt(u){const tp=LG.off&&LG.off.tp;if(!tp)throw new Error('portal closed');if(u.add!=null)tp.e=tp.e.filter(e=>e.id!==u.add);if(u.es)for(const e of u.es)if(!tp.e.some(x=>x.id===e.id))tp.e.push(e)}};
function cmUndo(){
  const c=cmState(),u=c.u;if(!u)return 'Nothing to undo';
  try{CM_UNDO[u.op](u)}catch(e){if(!e||!e.quiet)console.error(e);return 'That change can no longer be undone'}   /* quiet: simply too late (04m) */
  const n=c.log.filter(e=>e[6]===u.g);c.log=c.log.filter(e=>e[6]!==u.g);
  if(c.ed[u.s]){c.ed[u.s]--;if(c.ed[u.s]<=0)delete c.ed[u.s]}
  c.u=null;invalidate();saveNow();return n.length?'':'Undone'}

/* ---------- hub plumbing: the More tab gains Commissioner while the mode is on ---------- */
VIEWS.commish='Commissioner';
function cmNav(){
  const m=NAV.find(n=>n[0]==='more');if(!m)return;const a=m[2],i=a.indexOf('commish'),on=cmOn();
  if(on&&i<0)a.splice(1,0,'commish');else if(!on&&i>=0)a.splice(i,1);
  const ti=TABS.findIndex(x=>x[0]==='commish');if(on&&ti<0)TABS.splice(TABS.findIndex(x=>x[0]==='settings')+1,0,['commish',VIEWS.commish]);else if(!on&&ti>=0)TABS.splice(ti,1);
  if(!on&&TAB==='commish')TAB='settings'}
/* Settings › Commissioner: the switch (a one-time confirmation the first time it goes on) */
SETTINGS_EXTRA.push({card:'Commissioner',id:'cmMode',html:()=>{const on=cmOn();
  return `<div class="sr"><span class="sr-l">Commissioner mode<small>Edit any player, team, game, recruit and league rule. Every change goes into the Commissioner log.</small></span><div class="seg tg" id="cmModeSw"><button data-v="${on?0:1}" role="switch" aria-checked="${on}" aria-label="Commissioner mode"><i></i><span class="vh">${on?'On':'Off'}</span></button></div></div>`
   +(on?`<div class="sr"><span class="sr-l">Commissioner hub<small>More › Commissioner${LG.cm&&LG.cm.log&&LG.cm.log.length?` · ${LG.cm.log.length} logged change${LG.cm.log.length>1?'s':''}`:''}</small></span><button class="btn sm ghost" id="cmOpen">Open</button></div>`:'')},
  bind:()=>{const b=document.querySelector('#cmModeSw button');if(b)b.onclick=()=>cmToggle(b.dataset.v==='1');on('cmOpen',()=>{showHub('commish');$('#hubScroll').scrollTop=0})}});
function cmToggle(want){
  const set=v=>{LG.settings.commish=v;if(v)cmState().ok=1;saveNow();rerender();if(v)toast('Commissioner mode on · More › Commissioner')};
  if(!want){set(false);return}
  if(LG.cm&&LG.cm.ok){set(true);return}
  openModal(`<div class="cm-conf"><div class="eyebrow">Commissioner mode</div><div class="h2">Take full control of this dynasty?</div>
    <p class="note">You can edit any player, team, game, recruit and league rule. Every change goes into the Commissioner log with the season, the week and before → after, and the seasons you edit are marked in History and the record books.</p>
    <p class="note">Turn it off any time. The log and the marks stay.</p>
    <div class="btns cta"><button class="btn" id="cmYes">Turn on</button><button class="btn ghost" id="cmNo">Cancel</button></div></div>`);
  on('cmNo',closeModal);on('cmYes',()=>{closeModal();set(true)})}

/* ---------- small form pieces ---------- */
const cmSeg=(k,opts,val)=>`<div class="seg cm-sg" data-sg="${k}">${opts.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${String(v)===String(val)}">${l}</button>`).join('')}</div>`;
const cmTg=(k,on,lab)=>`<div class="seg tg" data-tg="${k}"><button type="button" role="switch" aria-checked="${!!on}" aria-label="${esc(lab||k)}"><i></i><span class="vh">${on?'On':'Off'}</span></button></div>`;
const cmStep=(k,lab,disp)=>`<div class="cm-st" data-st="${k}"><span class="cm-sl">${lab}</span><span class="cm-sc"><button type="button" class="cm-b" data-d="-1" aria-label="Lower ${esc(lab)}">−</button><output>${disp}</output><button type="button" class="cm-b" data-d="1" aria-label="Raise ${esc(lab)}">+</button></span></div>`;
const cmRow=(lab,ctl,note)=>`<div class="sr"><span class="sr-l">${lab}${note?`<small>${note}</small>`:''}</span>${ctl}</div>`;
const cmTeamsSorted=()=>LG.teams.slice().sort((a,b)=>a.city.localeCompare(b.city));
function cmTeamSel(id,val,all,filter){return `<select id="${id}" aria-label="Team">${all?`<option value="-1">${esc(all)}</option>`:''}${cmTeamsSorted().filter(t=>!filter||filter(t)).map(t=>`<option value="${t.id}"${t.id===val?' selected':''}>${esc(t.city)} (${esc(t.abbr)})</option>`).join('')}</select>`}
const cmConfSel=(id,val,all)=>`<select id="${id}" aria-label="Conference">${all?`<option value="-1">${esc(all)}</option>`:''}${LG.confs.map((c,i)=>`<option value="${i}"${i===val?' selected':''}>${esc(c.name)}${c.div==='FCS'?' (FCS)':''}</option>`).join('')}</select>`;
const cmErr=(m)=>{const e=$('#cmErr');if(e){e.textContent=m||'';e.hidden=!m;if(m)e.scrollIntoView({block:'nearest'})}if(m&&typeof haptic==='function')try{haptic('error')}catch(x){}};
/* binds steppers, segments, toggles, sliders and text fields inside root to a draft object D */
function cmBindForm(root,D,SP,changed){
  root.querySelectorAll('[data-st]').forEach(el=>{const k=el.dataset.st,sp=SP[k],out=el.querySelector('output');
    el.querySelectorAll('.cm-b').forEach(b=>{let rep=0,t0=0;const step=()=>{const v=Math.round(clamp(D[k]+(+b.dataset.d)*sp.st,sp.min,sp.max)*100)/100;if(v!==D[k]){D[k]=v;out.textContent=sp.f(v);changed&&changed(k)}};
      b.onpointerdown=e=>{e.preventDefault();step();t0=setTimeout(()=>{rep=setInterval(step,70)},380)};const stop=()=>{clearTimeout(t0);clearInterval(rep)};b.onpointerup=b.onpointerleave=b.onpointercancel=stop;
      b.onclick=e=>{if(e.detail===0)step()}})});   /* keyboard / controller press */
  root.querySelectorAll('[data-sg]').forEach(el=>{const k=el.dataset.sg;el.querySelectorAll('button').forEach(b=>b.onclick=()=>{const v=b.dataset.v;D[k]=typeof D[k]==='number'?+v:v;el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));changed&&changed(k)})});
  root.querySelectorAll('[data-tg]').forEach(el=>{const k=el.dataset.tg,b=el.querySelector('button');b.onclick=()=>{D[k]=!D[k];b.setAttribute('aria-checked',!!D[k]);b.querySelector('.vh').textContent=D[k]?'On':'Off';changed&&changed(k)}});
  root.querySelectorAll('input[data-r]').forEach(r=>{const k=r.dataset.r;r.oninput=()=>{D[k]=+r.value/10;r.parentNode.querySelector('output').textContent=a99(D[k]);changed&&changed(k)}});
  root.querySelectorAll('input[data-f],select[data-f]').forEach(i=>{const k=i.dataset.f;i.oninput=i.onchange=()=>{D[k]=i.tagName==='SELECT'&&typeof D[k]==='number'?+i.value:i.value;changed&&changed(k)}});
}

/* ---------- players ---------- */
const CM_PF=['first','last','num','pos','yr','rs','redshirt','ht','wt','dev','pot','inj','injWhy'];
const CM_INJ=['Ankle sprain','Hamstring','Knee','Shoulder','Concussion protocol','Wrist','Suspended','Rest'];
const CM_PSP={num:{min:1,max:99,st:1,f:v=>'#'+v},ht:{min:62,max:86,st:1,f:cmHt},wt:{min:150,max:400,st:5,f:v=>v+' lb'},pot:{min:.8,max:1.2,st:.05,f:v=>Math.round(v*100)},inj:{min:0,max:20,st:1,f:v=>v?v+(v>1?' weeks':' week'):'Healthy'}};
function cmPlayerHits(){
  const q=CM_UI.q.trim().toLowerCase(),out=[];
  for(const t of LG.teams){if(CM_UI.tm>=0&&t.id!==CM_UI.tm)continue;for(const p of t.roster){if(CM_UI.pos!=='All'&&p.pos!==CM_UI.pos)continue;if(q&&!(p.first+' '+p.last).toLowerCase().includes(q)&&String(p.num)!==q)continue;out.push([p,t,ovr(p)])}}
  out.sort((a,b)=>b[2]-a[2]);return out}
function cmPlayerRows(){const h=cmPlayerHits(),n=h.length;
  return (n?h.slice(0,50).map(([p,t])=>`<button class="lrow cm-row" data-pid="${p.id}"><span class="l">${badge(t,'sm')}<span><b>${esc(fullName(p))}</b>${p.inj>0?' <span class="tag hot">Out</span>':''}<br><small class="note">${p.pos} · #${p.num} · ${yrStr(p)} · ${esc(t.abbr)}</small></span></span>${ovrTag(p)}</button>`).join(''):'<p class="note">No players match.</p>')
    +(n>50?`<p class="note cm-more">Showing the top 50 of ${n.toLocaleString()} by overall. Search a name or pick a team to narrow it.</p>`:'')}
function cmPlayersHTML(){
  return `<div class="card"><div class="h2">Players</div><p class="note">Search the whole league, then tap a player to edit him.</p>
    <div class="cm-q"><input type="search" id="cmQ" placeholder="Search any player by name or number" value="${esc(CM_UI.q)}" autocomplete="off" enterkeyhint="search" aria-label="Search players"></div>
    <div class="cm-fl">${cmTeamSel('cmTm',CM_UI.tm,'All teams')}<button class="btn sm ghost" id="cmWalk">Add a walk-on</button></div>
    <div class="chips scrollx" id="cmPos">${['All',...POS_ORDER].map(p=>`<button class="chipbtn" data-v="${p}" aria-pressed="${CM_UI.pos===p}">${p}</button>`).join('')}</div>
    <div class="list cm-list" id="cmList">${cmPlayerRows()}</div></div>`}
function cmPlayerDraft(p){const D={};for(const k of CM_PF)D[k]=p[k];D.pot=cmPot(p);D.dev=p.dev|0;D.rs=!!p.rs;D.redshirt=!!p.redshirt;D.inj=Math.max(0,p.inj|0);D.injWhy=p.injWhy||'';D.ht=p.ht||72;D.wt=p.wt||200;for(const k of ATTR_KEYS)D[k]=p[k];return D}
function openCmPlayer(pid,keep){
  const f=cmFind(pid);if(!f){toast('That player is gone');return}const {p,t}=f;const D=keep||cmPlayerDraft(p);
  const ovrOf=()=>ovr99(Object.assign({},p,D));
  const ks=[...PATTR[D.pos],...ATTR_KEYS.filter(k=>!PATTR[D.pos].includes(k))];
  const rt=k=>`<div class="cm-rt${PATTR[D.pos].includes(k)?' cm-k':''}"><span class="cm-rl">${esc(attrName(D.pos,k))}</span><input type="range" min="10" max="50" step="1" value="${Math.round(D[k]*10)}" data-r="${k}" aria-label="${esc(attrName(D.pos,k))}"><output>${a99(D[k])}</output></div>`;
  const y=$('#modal').hidden?0:$('#modal').scrollTop;
  openModal(`<div class="cm-ed" id="cmEd"><div class="cm-hd" style="--c1:${t.c1}">${badge(t,'lg')}<div class="cm-hn"><div class="eyebrow">Commissioner · Player</div><div class="h2">${esc(fullName(p))}</div><small class="note">${esc(t.city)} · ${p.pos} · #${p.num} · ${yrStr(p)}</small></div><div class="cm-ovr"><em>OVR</em><b id="cmOvr">${ovrOf()}</b></div></div>
    <section class="cm-sec"><div class="cm-h">Identity</div>
      <div class="cm-two"><label class="cm-f"><span>First name</span><input type="text" data-f="first" maxlength="22" value="${esc(D.first)}" autocomplete="off"></label><label class="cm-f"><span>Last name</span><input type="text" data-f="last" maxlength="22" value="${esc(D.last)}" autocomplete="off"></label></div>
      <div class="cm-grid">${cmStep('num','Number',CM_PSP.num.f(D.num))}<label class="cm-f cm-pos"><span>Position</span><select data-f="pos" id="cmPosSel">${POS_ORDER.map(x=>`<option value="${x}"${x===D.pos?' selected':''}>${x}</option>`).join('')}</select></label>${cmStep('ht','Height',cmHt(D.ht))}${cmStep('wt','Weight',CM_PSP.wt.f(D.wt))}</div>
      ${cmRow('Class',cmSeg('yr',[[1,'FR'],[2,'SO'],[3,'JR'],[4,'SR']],D.yr))}
      ${cmRow('Redshirt year used','<span class="cm-tgw">'+cmTg('rs',D.rs,'Redshirt year used')+'</span>','Shows as RS; the extra year is spent')}
      ${cmRow('Redshirting this season','<span class="cm-tgw">'+cmTg('redshirt',D.redshirt,'Redshirting this season')+'</span>','Sits out and keeps the year')}</section>
    <section class="cm-sec"><div class="cm-h">Ratings <small>Overall recomputes as you drag. Bold: what his position's overall counts.</small></div><div class="cm-rts">${ks.map(rt).join('')}</div></section>
    <section class="cm-sec"><div class="cm-h">Development</div>${cmRow('Dev trait',cmSeg('dev',RC_DEV.map((n,i)=>[i,n]),D.dev))}<div class="cm-grid">${cmStep('pot','Potential',CM_PSP.pot.f(D.pot))}</div><p class="note">Potential 80–120 (100 is average) scales offseason growth with the dev trait.</p></section>
    <section class="cm-sec"><div class="cm-h">Health</div><div class="cm-grid">${cmStep('inj','Weeks out',CM_PSP.inj.f(D.inj))}<label class="cm-f"><span>Reason</span><select data-f="injWhy">${[...new Set([D.injWhy,...CM_INJ].filter(Boolean))].map(x=>`<option${x===D.injWhy?' selected':''}>${esc(x)}</option>`).join('')}</select></label></div>
      <div class="btns"><button type="button" class="btn sm ghost" id="cmHeal"${D.inj>0?'':' disabled'}>Heal now</button></div></section>
    <p class="cm-err" id="cmErr" role="alert" hidden></p>
    <div class="btns cta cm-act"><button class="btn" id="cmSave">Save changes</button><button class="btn ghost" id="cmCancel">Close</button></div>
    <section class="cm-sec"><div class="cm-h">Roster moves <small>Saved at once and logged</small></div>
      <div class="cm-mvr">${cmTeamSel('cmTo',-1,'Move to…',x=>x.id!==t.id)}<button class="btn sm ghost" id="cmXfer">Forced transfer</button></div>
      <div class="btns"><button class="btn sm ghost cm-danger" id="cmRel">Release him</button></div></section></div>`,true);
  $('#modal').scrollTop=y;
  const root=$('#cmEd');
  cmBindForm(root,D,CM_PSP,k=>{$('#cmOvr').textContent=ovrOf();if(k==='pos')openCmPlayer(pid,D);if(k==='inj')$('#cmHeal').disabled=!(D.inj>0)});
  on('cmHeal',()=>{D.inj=0;root.querySelector('[data-st="inj"] output').textContent=CM_PSP.inj.f(0);$('#cmHeal').disabled=true});
  on('cmCancel',()=>{closeModal();rerender()});
  on('cmSave',()=>{const e=cmPlayerSave(p,t,D);if(e){cmErr(e);return}toast('Saved · logged');closeModal();rerender()});
  on('cmXfer',()=>{const to=+$('#cmTo').value;const e=cmTransfer(p.id,to);if(e){cmErr(e);return}const d=LG.teams[to];toast(`${fullName(p)} moved to ${d.city}${d.roster.length>ROSTER_CAP?` (${d.roster.length} players)`:''}`);openCmPlayer(p.id)});
  on('cmRel',()=>{const b=$('#cmRel');if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Tap again to release';return}const e=cmRelease(p.id);if(e){cmErr(e);return}toast(`${fullName(p)} released`);closeModal();rerender()});
}
function cmCheckPlayer(p,t,D){
  const nm=/^[A-Za-z][A-Za-z .'’-]{0,21}$/;D.first=String(D.first||'').trim();D.last=String(D.last||'').trim();
  if(!nm.test(D.first))return 'First name: 1 to 22 letters (spaces, hyphens, periods and apostrophes are fine).';
  if(!nm.test(D.last))return 'Last name: 1 to 22 letters (spaces, hyphens, periods and apostrophes are fine).';
  if(!Number.isInteger(D.num)||D.num<1||D.num>99)return 'Number: 1 to 99.';
  if(D.num!==p.num){const o=t.roster.find(x=>x!==p&&x.num===D.num);if(o)return `#${D.num} is worn by ${fullName(o)} (${o.pos}).`;if(typeof retiredNums==='function'&&retiredNums(t).includes(D.num))return `#${D.num} is retired at ${t.city}.`}
  if(!POS_ORDER.includes(D.pos))return 'Pick a position.';
  if(D.pos!==p.pos){if(LG.rtg&&p.id===LG.rtg.pid)return 'Your Road to Glory player keeps his position.';const left=t.roster.filter(x=>x!==p&&x.pos===p.pos).length;if(left<STARTERS[p.pos])return `${t.city} would have ${left} ${p.pos}${left===1?'':'s'} left; a team needs ${STARTERS[p.pos]}.`}
  if(![1,2,3,4].includes(+D.yr))return 'Class: FR, SO, JR or SR.';
  if(!(D.ht>=60&&D.ht<=90))return 'Height: 5′0″ to 7′6″.';
  if(!(D.wt>=140&&D.wt<=420))return 'Weight: 140 to 420 lb.';
  for(const k of ATTR_KEYS)if(!(D[k]>=1&&D[k]<=5))return `${ANAME[k]}: 25 to 99.`;
  if(![0,1,2,3].includes(+D.dev))return 'Pick a dev trait.';
  if(!(D.pot>=.795&&D.pot<=1.205))return 'Potential: 80 to 120.';
  if(!Number.isInteger(D.inj)||D.inj<0||D.inj>20)return 'Weeks out: 0 to 20.';
  return ''}
function cmPlayerSave(p,t,D){
  const err=cmCheckPlayer(p,t,D);if(err)return err;D.yr=+D.yr;D.dev=+D.dev;if(!(D.inj>0))D.injWhy='';
  const who=`${fullName(p)} · ${t.abbr} ${p.pos}`,o0=ovr99(p),rows=[],f={};
  const lab={first:'First name',last:'Last name',num:'Number',pos:'Position',yr:'Class',rs:'Redshirt year used',redshirt:'Redshirting',ht:'Height',wt:'Weight',dev:'Dev trait',pot:'Potential',inj:'Weeks out',injWhy:'Injury'};
  const fm={num:v=>'#'+v,yr:v=>YR[v-1],rs:v=>v?'Yes':'No',redshirt:v=>v?'Yes':'No',ht:cmHt,wt:v=>v+' lb',dev:v=>RC_DEV[v|0],pot:v=>Math.round(v*100),inj:v=>v?v+' wk':'Healthy',injWhy:v=>v||'—'};
  const cur=k=>k==='pot'?cmPot(p):k==='rs'||k==='redshirt'?!!p[k]:k==='dev'?p.dev|0:k==='inj'?Math.max(0,p.inj|0):k==='injWhy'?(p.inj>0?p.injWhy||'':''):p[k];
  for(const k of CM_PF){const a=D[k],b=cur(k);if(typeof a==='number'?Math.abs(a-(+b||0))<1e-6:a===b)continue;f[k]=p[k]===undefined?null:p[k];rows.push([`${who} · ${lab[k]}`,(fm[k]||String)(b),(fm[k]||String)(a)])}
  for(const k of ATTR_KEYS){if(Math.abs(D[k]-p[k])<.05)continue;f[k]=p[k];rows.push([`${who} · ${attrName(D.pos,k)}`,a99(p[k]),a99(D[k])])}
  if(!rows.length)return 'Nothing has changed yet.';
  if(f.inj!==undefined||f.injWhy!==undefined){f.inj=p.inj;f.injWhy=p.injWhy||'';f.injNew=p.injNew===undefined?null:p.injNew}
  const oldPos=p.pos;
  for(const k in f){if(k==='injNew')continue;if(k==='pot')p.pot=D.pot;else p[k]=D[k]}
  if(p.inj>0){p.injWhy=D.injWhy||'Injury';delete p.injNew}else{p.inj=0;p.injWhy='';delete p.injNew}
  if(oldPos!==p.pos)cmDco(t,p.id);
  invalidate();const o1=ovr99(p);if(o1!==o0)rows.push([`${who} · Overall`,o0,o1]);
  cmCommit('p',rows,{op:'pf',pid:p.id,f});return ''}
function cmTransfer(pid,to){
  const f=cmFind(pid);if(!f)return 'That player is gone.';const {p,t}=f,d=LG.teams[to];
  if(!d)return 'Pick a team to move him to.';if(d===t)return `He already plays for ${t.city}.`;
  if(LG.rtg&&p.id===LG.rtg.pid)return 'Your Road to Glory player can’t be moved here.';
  if(d.roster.length>=CM_CAP)return `${d.city} already has ${d.roster.length} players (the commissioner limit is ${CM_CAP}). Release someone first.`;
  const left=t.roster.filter(x=>x!==p&&x.pos===p.pos).length;if(left<STARTERS[p.pos])return `${t.city} would have ${left} ${p.pos}${left===1?'':'s'} left; a team needs ${STARTERS[p.pos]}.`;
  const num=p.num,cap=t.id===LG.user&&LG.captains.includes(p.id),tr=p.tr===undefined?null:p.tr;
  t.roster=t.roster.filter(x=>x!==p);cmDco(t,p.id);if(cap)LG.captains=LG.captains.filter(x=>x!==p.id);
  if(d.roster.some(x=>x.num===p.num)||(typeof retiredNums==='function'&&retiredNums(d).includes(p.num)))p.num=0;
  d.roster.push(p);if(!p.num)assignNumbers(d);p.tr=LG.season;
  cmCommit('p',[[`${fullName(p)} · ${p.pos} · forced transfer`,t.abbr,d.abbr]],{op:'mv',pid,from:t.id,to:d.id,num,cap,tr});return ''}
function cmRelease(pid){
  const f=cmFind(pid);if(!f)return 'That player is gone.';const {p,t}=f;
  if(LG.rtg&&p.id===LG.rtg.pid)return 'Your Road to Glory player can’t be released here.';
  const left=t.roster.filter(x=>x!==p&&x.pos===p.pos).length;if(left<STARTERS[p.pos])return `${t.city} would have ${left} ${p.pos}${left===1?'':'s'} left; a team needs ${STARTERS[p.pos]}.`;
  const cap=t.id===LG.user&&LG.captains.includes(p.id);t.roster=t.roster.filter(x=>x!==p);cmDco(t,p.id);if(cap)LG.captains=LG.captains.filter(x=>x!==p.id);
  cmCommit('p',[[`${fullName(p)} · ${t.abbr} ${p.pos}`,'On the roster','Released']],{op:'rel',tid:t.id,p:JSON.parse(JSON.stringify(p)),cap});return ''}
function cmWalkOn(tid,pos){
  const t=LG.teams[tid];if(!t)return ['Pick a team.'];if(!POS_ORDER.includes(pos))return ['Pick a position.'];if(t.roster.length>=CM_CAP)return [`${t.city} already has ${t.roster.length} players (the commissioner limit is ${CM_CAP}).`];
  const p=genPlayer(pos,Math.max(1.3,qOf(t)-.7),1);p.num=0;t.roster.push(p);assignNumbers(t);
  cmCommit('p',[[`Walk-on · ${t.abbr} ${pos}`,'—',fullName(p)]],{op:'add',tid,pid:p.id});return ['',p]}
function openCmWalkOn(){
  const W={t:CM_UI.tm>=0?CM_UI.tm:LG.user,pos:'WR'};
  openModal(`<div class="cm-ed" id="cmEd"><div class="eyebrow">Commissioner · Walk-on</div><div class="h2">Add a walk-on</div><p class="note">A freshman walk-on joins the roster with ratings a little under the team's level. Edit him next.</p>
    <label class="cm-f"><span>Team</span>${cmTeamSel('cmWT',W.t)}</label>${cmRow('Position',cmSeg('pos',POS_ORDER.map(x=>[x,x]),W.pos))}
    <p class="cm-err" id="cmErr" role="alert" hidden></p><div class="btns cta"><button class="btn" id="cmWGo">Add walk-on</button><button class="btn ghost" id="cmWX">Cancel</button></div></div>`);
  cmBindForm($('#cmEd'),W,{});on('cmWX',closeModal);
  on('cmWGo',()=>{const [e,p]=cmWalkOn(+$('#cmWT').value,W.pos);if(e){cmErr(e);return}toast(`${fullName(p)} joins as a walk-on`);openCmPlayer(p.id)})}

/* ---------- teams ---------- */
const CM_TSP={prestige:{min:1,max:5,st:1,f:v=>'★'.repeat(v)+'☆'.repeat(5-v)},sh:{min:-15,max:15,st:1,f:v=>(v>0?'+':v<0?'−':'±')+Math.abs(v)},nil:{min:0,max:60000,st:250,f:v=>money(v)},credits:{min:0,max:999,st:1,f:v=>v+' CC'}};
function cmHelmet(){return `<svg class="cm-helm" viewBox="0 0 132 100" aria-hidden="true"><path class="sh" d="M22 66C14 34 38 10 72 10c30 0 50 21 48 50l-8 3-3 13-46 5c-20 2-37-5-41-15z"/><path class="st" d="M54 12c26-6 52 8 62 30" fill="none"/><path class="ed" d="M22 66c4 10 21 17 41 15l46-5 3-13 8-3"/><circle class="er" cx="66" cy="54" r="5.5"/><path class="fm" d="M109 52h18M109 64h18M112 76l15-10M117 48v30M125 50v22"/><text class="dc" x="66" y="40" text-anchor="middle"></text></svg>`}
function cmPrevHTML(t){return `<div class="cm-prev" id="cmPrev"><div class="cm-pv-h">${cmHelmet()}</div><div class="cm-band"><b class="cm-bc"></b><span class="cm-bn"></span></div><div class="cm-bug"><span class="cm-bt me"><i class="cm-mono"></i><b class="cm-ab"></b><em>24</em></span><span class="cm-bt op"><i class="cm-mono">OP</i><b>OPP</b><em>17</em></span><span class="cm-bq"><b>4TH</b> 2:14</span></div></div>`}
function cmPrevPaint(D){const el=$('#cmPrev');if(!el)return;const ok=c=>/^#[0-9A-F]{6}$/i.test(c),c1=ok(D.c1)?D.c1:'#555555',c2=ok(D.c2)?D.c2:'#FFFFFF';
  el.style.setProperty('--h1',c1);el.style.setProperty('--h2',c2);el.style.setProperty('--hk',inkOn(c1));
  const ab=String(D.abbr||'').toUpperCase().slice(0,5),mono=typeof monoOf==='function'?monoOf({city:D.city,abbr:ab}):ab.slice(0,2);
  el.querySelector('.dc').textContent=ab.slice(0,4);el.querySelector('.cm-ab').textContent=ab;el.querySelector('.cm-bt.me .cm-mono').textContent=mono;el.querySelector('.cm-bc').textContent=D.city||'';el.querySelector('.cm-bn').textContent=D.name||''}
function cmTeamDraft(t){const D={city:t.city,name:t.name,abbr:t.abbr,c1:String(t.c1).toUpperCase(),c2:String(t.c2||'#FFFFFF').toUpperCase(),prestige:t.prestige|0||1,sh:0};if(t.id===LG.user){D.nil=Math.round(LG.nil||0);D.credits=LG.credits|0}return D}
function openCmTeam(tid,keep){
  const t=LG.teams[tid];if(!t)return;const D=keep||cmTeamDraft(t),mine=tid===LG.user,c=cmState(),pend=c.mv[tid];
  const ovrNow=tOvr99(teamOvr(t)),ovrOf=()=>tOvr99(teamOvr(t)+D.sh/10);
  const s=staffOf(t)||{},coachLn=(role,lab)=>{const x=s[role],me=mine&&role==='hc';return `<div class="lrow cm-co"><span class="l"><span class="tag">${lab}</span><span><b>${x?esc(me&&(!x.name||x.name==='Coach')?'You':x.name):'Vacant'}</b>${x&&x.int?' <small class="note">(interim)</small>':''}${me&&x.name&&x.name!=='Coach'?' <small class="note">(you)</small>':''}<br><small class="note cm-cn">${x?cmCoachLine(x,me):'Open job'}</small></span></span>${me?'':`<span class="cm-cob"><button class="btn sm ghost" data-hire="${role}">Hire</button>${x?`<button class="btn sm ghost cm-danger" data-fire="${role}">Fire</button>`:''}</span>`}</div>`};
  const y=$('#modal').hidden?0:$('#modal').scrollTop;
  openModal(`<div class="cm-ed" id="cmEd"><div class="cm-hd" style="--c1:${t.c1}">${badge(t,'lg')}<div class="cm-hn"><div class="eyebrow">Commissioner · Team</div><div class="h2 cm-wrap">${esc(t.city)}</div><small class="note">${esc(t.name)} · ${esc(confName(t.conf))} · ${recStr(t)} · OVR ${ovrNow}</small></div></div>
    <section class="cm-sec"><div class="cm-h">Identity and colours</div>${cmPrevHTML(t)}
      <div class="cm-two"><label class="cm-f"><span>School</span><input type="text" data-f="city" maxlength="28" value="${esc(D.city)}" autocomplete="off"></label><label class="cm-f"><span>Nickname</span><input type="text" data-f="name" maxlength="24" value="${esc(D.name)}" autocomplete="off"></label></div>
      <div class="cm-two"><label class="cm-f"><span>Abbreviation</span><input type="text" data-f="abbr" maxlength="5" value="${esc(D.abbr)}" autocomplete="off" autocapitalize="characters"></label><span></span></div>
      <div class="cm-cols">${[['c1','Primary colour'],['c2','Secondary colour']].map(([k,l])=>`<label class="cm-f cm-col"><span>${l}</span><span class="cm-cw"><input type="color" id="cmC-${k}" value="${D[k]}" aria-label="${l}"><input type="text" id="cmH-${k}" value="${D[k]}" maxlength="7" autocomplete="off" aria-label="${l} hex"></span></label>`).join('')}</div>
      <div class="btns"><button type="button" class="btn sm ghost" id="cmSwap">Swap colours</button><button type="button" class="btn sm ghost" id="cmBuilder">Badge &amp; uniforms…</button></div></section>
    <section class="cm-sec"><div class="cm-h">Program</div><div class="cm-grid">${cmStep('prestige','Prestige',CM_TSP.prestige.f(D.prestige))}${cmStep('sh','Roster strength',CM_TSP.sh.f(D.sh))}</div>
      <p class="note">Roster strength moves every player's ratings one step (about two overall points) per tap. Team overall: <b id="cmTO">${ovrOf()}</b>${D.sh?` (now ${ovrNow})`:''}.</p>
      ${mine?`<div class="cm-grid">${cmStep('nil','NIL budget',CM_TSP.nil.f(D.nil))}${cmStep('credits','Coaching credits',CM_TSP.credits.f(D.credits))}</div>`:''}</section>
    <p class="cm-err" id="cmErr" role="alert" hidden></p>
    <div class="btns cta cm-act"><button class="btn" id="cmSave">Save changes</button><button class="btn ghost" id="cmCancel">Close</button></div>
    <section class="cm-sec"><div class="cm-h">Coaching staff <small>Hires and firings save at once</small></div><div class="list">${coachLn('hc','HC')}${coachLn('oc','OC')}${coachLn('dc','DC')}</div></section>
    <section class="cm-sec"><div class="cm-h">Conference <small>Moves take effect next season; the schedule is rebuilt by the usual rules</small></div>
      <p class="note">Now: <b>${esc(confName(t.conf))}</b>${pend!=null?` · moving to the <b>${esc(confName(pend))}</b> in ${LG.season+1}`:''}</p>
      <div class="cm-mvr">${cmConfSel('cmCf',pend!=null?pend:t.conf)}<button class="btn sm ghost" id="cmCfGo">Move next season</button></div>
      ${pend!=null?'<div class="btns"><button class="btn sm ghost" id="cmCfX">Cancel the move</button></div>':''}</section></div>`,true);
  $('#modal').scrollTop=y;
  const root=$('#cmEd');cmPrevPaint(D);
  cmBindForm(root,D,CM_TSP,k=>{if(k==='sh')$('#cmTO').textContent=ovrOf();cmPrevPaint(D)});
  for(const k of ['c1','c2']){const ci=$('#cmC-'+k),hx=$('#cmH-'+k);
    ci.oninput=()=>{D[k]=ci.value.toUpperCase();hx.value=D[k];cmPrevPaint(D)};
    hx.oninput=()=>{let v=hx.value.trim().toUpperCase();if(v&&v[0]!=='#')v='#'+v;D[k]=v;if(/^#[0-9A-F]{6}$/.test(v))ci.value=v;cmPrevPaint(D)}}
  on('cmSwap',()=>{[D.c1,D.c2]=[D.c2,D.c1];openCmTeam(tid,D)});
  on('cmBuilder',()=>{closeModal();openEditor(tid,()=>{saveNow();openCmTeam(tid)})});
  on('cmCancel',()=>{closeModal();rerender()});
  on('cmSave',()=>{const e=cmTeamSave(t,D);if(e){cmErr(e);return}toast('Saved · logged');closeModal();rerender()});
  root.querySelectorAll('[data-fire]').forEach(b=>b.onclick=()=>{if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirm';return}const e=cmFire(tid,b.dataset.fire);if(e){cmErr(e);return}toast('Coach fired · interim named');openCmTeam(tid,D)});
  root.querySelectorAll('[data-hire]').forEach(b=>b.onclick=()=>openCmHire(tid,b.dataset.hire,D));
  on('cmCfGo',()=>{const e=cmMoveConf(tid,+$('#cmCf').value);if(e){cmErr(e);return}toast('Conference move set for next season');openCmTeam(tid,D)});
  on('cmCfX',()=>{const e=cmMoveConf(tid,t.conf);if(e){cmErr(e);return}openCmTeam(tid,D)});
}
function cmCheckTeam(t,D){
  const tx=/^[A-Za-z0-9][A-Za-z0-9 .&'’()-]{1,27}$/;D.city=String(D.city||'').trim();D.name=String(D.name||'').trim();D.abbr=String(D.abbr||'').trim().toUpperCase();D.c1=String(D.c1).toUpperCase();D.c2=String(D.c2).toUpperCase();
  if(!tx.test(D.city))return 'School: 2 to 28 letters or numbers.';
  if(!tx.test(D.name)||D.name.length>24)return 'Nickname: 2 to 24 letters or numbers.';
  if(!/^[A-Z0-9&]{2,5}$/.test(D.abbr))return 'Abbreviation: 2 to 5 capital letters or numbers.';
  const dup=LG.teams.find(x=>x!==t&&String(x.abbr).toUpperCase()===D.abbr);if(dup)return `${D.abbr} is already ${dup.city}'s abbreviation.`;
  for(const k of ['c1','c2'])if(!/^#[0-9A-F]{6}$/.test(D[k]))return `${k==='c1'?'Primary':'Secondary'} colour: a hex code like #C8102E.`;
  if(D.c1===D.c2)return 'Pick two different colours.';
  if(!Number.isInteger(D.prestige)||D.prestige<1||D.prestige>5)return 'Prestige: 1 to 5 stars.';
  if(!Number.isInteger(D.sh)||Math.abs(D.sh)>15)return 'Roster strength: −15 to +15 steps.';
  if(t.id===LG.user){if(!(D.nil>=0&&D.nil<=60000))return 'NIL budget: $0 to $60M.';if(!Number.isInteger(D.credits)||D.credits<0||D.credits>999)return 'Coaching credits: 0 to 999.'}
  return ''}
function cmTeamSave(t,D){
  const err=cmCheckTeam(t,D);if(err)return err;const rows=[],f={},lf={},nm=t.city;let snap=null;
  const L1={city:'School',name:'Nickname',abbr:'Abbreviation',c1:'Primary colour',c2:'Secondary colour',prestige:'Prestige'};
  for(const k in L1){const b=k==='c1'||k==='c2'?String(t[k]).toUpperCase():t[k];if(D[k]===b)continue;f[k]=t[k];rows.push([`${nm} · ${L1[k]}`,k==='prestige'?b+'★':b,k==='prestige'?D[k]+'★':D[k]])}
  if(D.sh){snap={};const o0=tOvr99(teamOvr(t));for(const p of t.roster){snap[p.id]=cmEnc(p);for(const k of ATTR_KEYS)p[k]=r1(p[k]+D.sh/10)}f.q=t.q==null?null:t.q;t.q=clamp(qOf(t)+D.sh/10,.5,5);invalidate();rows.push([`${nm} · Roster strength (team overall)`,o0,tOvr99(teamOvr(t))])}
  if(t.id===LG.user){if(Math.round(LG.nil||0)!==D.nil){lf.nil=LG.nil;rows.push([`${nm} · NIL budget`,money(LG.nil||0),money(D.nil)]);LG.nil=D.nil}
    if((LG.credits|0)!==D.credits){lf.credits=LG.credits;rows.push([`${nm} · Coaching credits`,LG.credits|0,D.credits]);LG.credits=D.credits}}
  if(!rows.length)return 'Nothing has changed yet.';
  for(const k in L1)if(k in f)t[k]=D[k];
  if('c1' in f||'c2' in f){if(typeof UNI_VER!=='undefined')UNI_VER++;if(t.id===LG.user&&typeof applyTeamTheme==='function')applyTeamTheme(t)}
  cmCommit('t',rows,{op:'tf',tid:t.id,f,lf,snap});return ''}
function cmFire(tid,role){
  const t=LG.teams[tid],mine=tid===LG.user;if(!t)return 'Pick a team.';if(mine&&role==='hc')return 'That’s you.';
  const s=mine?LG.staff:t.staff;if(!s)return 'This team has no staff yet.';const c=s[role];if(!c)return 'That job is already open.';
  const nx=role==='hc'?Object.assign(genCoach('hc',Math.max(1,staffQ(t)-1),{t}),{int:1,ten:0,sec:50,yrs:1}):Object.assign(genCoach(role,Math.max(1,staffQ(t)-1.1),{t}),{int:1,role});
  s[role]=nx;if(role==='hc'&&c.r>=3&&(c.age||50)<64){delete c.hot;(LG.cfree||(LG.cfree=[])).push(c);if(LG.cfree.length>12)LG.cfree.shift()}
  if(role==='hc'&&typeof cfeed==='function')try{cfeed(LG,{k:'f',t:t.id,n:c.name,c:sigOf(c),x:recStr(t)});cfeed(LG,{k:'i',t:t.id,n:nx.name,c:sigOf(nx),x:'',w:cmWk()})}catch(e){}
  if(!isFCS(t)&&role==='hc')LG.news.unshift({t:`${t.city} fires ${c.name}. ${nx.name} is the interim head coach.`});
  cmCommit('c',[[`${t.abbr} ${role.toUpperCase()} · fired`,c.name,nx.name+' (interim)']],{op:'co',tid,role,c});return ''}
/* a coach's one-line summary: CPU coaches and coordinators have a 1–5 rating and traits; you have a coach level and the
   signature your skill tree earns (04h userSig) */
function cmCoachLine(x,me){const tn=k=>{const X=typeof trOf==='function'?trOf(k):null;return X?X.n:''};
  if(me){const sg=typeof userSig==='function'?tn(userSig(LG)):'';return esc(`Coach level ${LG.coach.lvl||1}${sg?' · '+sg:''}`)}
  const r=Number.isFinite(+x.r)?`Rating ${tOvr99(+x.r)}`:'',tr=(x.traits||[]).map(tn).filter(Boolean).join(', ');
  return esc([r,tr||'No trait',x.age?'age '+x.age:''].filter(Boolean).join(' · '))}
let CM_CAND=null;
function openCmHire(tid,role,D){
  const t=LG.teams[tid];if(!CM_CAND||CM_CAND.k!==tid+role){const q=staffQ(t)-(role==='hc'?0:.3),list=[.9,.4,-.1,-.6].map(d=>genCoach(role,clamp(q+d+R(-.2,.2),1,5.4),{t}));
    if(role==='hc')for(const c of (LG.cfree||[]).slice(-3))list.push(c);CM_CAND={k:tid+role,list}}
  const L=CM_CAND.list;
  openModal(`<div class="cm-ed" id="cmEd"><div class="eyebrow">Commissioner · ${esc(t.city)}</div><div class="h2">Hire a ${role==='hc'?'head coach':role==='oc'?'offensive coordinator':'defensive coordinator'}</div>
    <div class="list">${L.map((c,i)=>`<div class="lrow cm-co"><span class="l"><span class="ovr">${Number.isFinite(+c.r)?tOvr99(+c.r):'—'}</span><span><b>${esc(c.name)}</b>${(LG.cfree||[]).includes(c)?' <small class="note">(available)</small>':''}<br><small class="note cm-cn">${cmCoachLine(c,false)} · ${money(c.sal||0)}/yr</small></span></span><button class="btn sm" data-pick="${i}">Hire</button></div>`).join('')}</div>
    <p class="cm-err" id="cmErr" role="alert" hidden></p><div class="btns"><button class="btn ghost" id="cmHX">Back</button></div></div>`);
  on('cmHX',()=>openCmTeam(tid,D));
  document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{const e=cmHire(tid,role,L[+b.dataset.pick]);if(e){cmErr(e);return}CM_CAND=null;toast('Hired · logged');openCmTeam(tid,D)})}
function cmHire(tid,role,c){
  const t=LG.teams[tid],mine=tid===LG.user;if(!t||!c)return 'Pick a coach.';if(mine&&role==='hc')return 'That’s you.';
  const s=mine?LG.staff:t.staff;if(!s)return 'This team has no staff yet.';const old=s[role]||null;
  if(LG.cfree)LG.cfree=LG.cfree.filter(x=>x!==c);delete c.int;delete c.hot;delete c.pick;
  if(role==='hc'){Object.assign(c,{ten:0,yrs:rint(4,6),sec:65,sal:coachSalary('hc',c.r,t)});delete c.role;t.newHC=LG.season}else c.role=role;
  s[role]=c;if(role==='hc'&&typeof cfeed==='function')try{cfeed(LG,{k:'h',t:t.id,n:c.name,c:sigOf(c),x:''})}catch(e){}
  cmCommit('c',[[`${t.abbr} ${role.toUpperCase()} · hired`,old?old.name:'Vacant',c.name]],{op:'co',tid,role,c:old});return ''}
function cmMoveConf(tid,ci){
  const t=LG.teams[tid],c=cmState();if(!t)return 'Pick a team.';if(!(Number.isInteger(ci)&&LG.confs[ci]))return 'Pick a conference.';
  const prev=c.mv[tid]!=null?c.mv[tid]:null,to=prev!=null?prev:t.conf;if(ci===to)return `${t.city} is already set for the ${confName(ci)}.`;
  if(ci===t.conf)delete c.mv[tid];else c.mv[tid]=ci;
  cmCommit('t',[[`${t.city} · conference from ${LG.season+1}`,confName(to),confName(ci)]],{op:'cf',tid,prev});return ''}
/* new season (03 startNewSeason, after the 2026 alignment sync and before the schedule is built) */
function cmSeason(L){
  const c=L&&L.cm;if(!c)return;c.cf=c.cf||{};
  for(const id in c.mv||{}){const t=L.teams[id],ci=c.mv[id];if(!t||!L.confs[ci])continue;c.cf[id]=ci;if(Array.isArray(L.news))L.news.unshift({t:`Realignment: ${t.city} plays in the ${confName(ci,L)} from ${L.season}.`,good:true})}
  c.mv={};
  for(const id in c.cf){const t=L.teams[id],ci=c.cf[id];if(t&&L.confs[ci]&&t.conf!==ci)cmPlace(L,t,ci)}}
function cmPlace(L,t,ci){
  const oc=L.confs[t.conf],k=L.confs[ci];
  if(oc){if(Array.isArray(oc.less))oc.less=oc.less.filter(x=>x!==t.id);if(Array.isArray(oc.dv))for(const d of oc.dv)d.ids=d.ids.filter(x=>x!==t.id)}
  t.conf=ci;if(k.div)t.div=k.div;
  if(Array.isArray(k.dv)&&k.dv.length&&!k.dv.some(d=>d.ids.includes(t.id)))k.dv.reduce((a,b)=>b.ids.length<a.ids.length?b:a).ids.push(t.id)}
function cmTeamsHTML(){
  const q=CM_UI.tq.trim().toLowerCase(),mv=cmState().mv;
  const list=cmTeamsSorted().filter(t=>(CM_UI.tc<0||t.conf===CM_UI.tc)&&(!q||(t.city+' '+t.name+' '+t.abbr).toLowerCase().includes(q)));
  return `<div class="card"><div class="h2">Teams</div><p class="note">Names, colours, prestige, budget, coaches and conference.</p>
    <div class="cm-q"><input type="search" id="cmTQ" placeholder="Search schools" value="${esc(CM_UI.tq)}" autocomplete="off" enterkeyhint="search" aria-label="Search schools"></div>
    <div class="cm-fl">${cmConfSel('cmTC',CM_UI.tc,'All conferences')}</div>
    <div class="list cm-list" id="cmTList">${list.slice(0,80).map(t=>`<button class="lrow cm-row" data-tid="${t.id}"><span class="l">${badge(t,'sm')}<span><b>${esc(t.city)}</b> <small class="note">${esc(t.name)}</small><br><small class="note">${esc(confName(t.conf))} · ${'★'.repeat(t.prestige)}${mv[t.id]!=null?` · <span class="cm-pend">to ${esc(confName(mv[t.id]))} in ${LG.season+1}</span>`:''}</small></span></span><span class="ovr">${tOvr99(teamOvr(t))}</span></button>`).join('')||'<p class="note">No schools match.</p>'}
    ${list.length>80?`<p class="note cm-more">${list.length-80} more · search or pick a conference.</p>`:''}</div></div>`}

/* ---------- schedule ---------- */
const cmGW=wi=>{const w=LG.weeks[wi];return w&&w.kind==='reg'&&wi<LG.R?w.games:null};
const cmGameOf=(wi,id)=>{const gs=cmGW(wi);return gs?gs.find(g=>g.h===id||g.a===id)||null:null};
function cmCount(id){let n=0;for(let w=0;w<LG.R;w++){const gs=cmGW(w);if(gs)for(const g of gs)if(g.h===id||g.a===id)n++}return n}
const cmMaxG=t=>isFCS(t)?(((LG.confs[t.conf]||{}).games)||12):12;
const cmMinG=t=>isFCS(t)?8:10;
const cmOpenWk=wi=>LG.phase==='regular'&&wi>=LG.week&&wi<LG.R;
const cmLocked=(wi,g)=>!cmOpenWk(wi)||g.hs!=null||!!(LG.live&&wi===LG.week&&(g.h===LG.user||g.a===LG.user));
function cmMet(a,b,except){for(let w=0;w<LG.R;w++){const gs=cmGW(w);if(gs)for(const g of gs)if(g!==except&&((g.h===a&&g.a===b)||(g.h===b&&g.a===a)))return LG.weeks[w].label}return null}
const cmGCopy=g=>JSON.parse(JSON.stringify(g));
/* dates, kickoff, weather and tags after a change (the real date stays only while the game keeps its week and home team) */
function cmFix(g,wi,keepDate){
  const L=LG,H=L.teams[g.h],A=L.teams[g.a];
  if(H.conf===A.conf&&!isInd(L,H)&&NC_RIVAL.has(H.abbr+'|'+A.abbr))g.nc=true;else delete g.nc;
  g.rival=H.rival===A.id&&A.rival===H.id;if(g.rival&&(H.trophy||A.trophy))g.tag=H.trophy||A.trophy;
  if(typeof rivTag==='function'&&Array.isArray(L.rivalries))rivTag(L,g);
  if(!g.neutral){delete g.site;delete g.sl}
  if(!keepDate){delete g.d;delete g.ko;delete g.tz}
  if(typeof gameKick==='function')try{gameKick(L,g,wi)}catch(e){g.wx=g.wx||weatherFor(wi)}else g.wx=weatherFor(wi)}
function cmSimWin(g,wid){let hs=0,as=0;for(let i=0;i<80;i++){[hs,as]=simScore(g.h,g.a,g.neutral,g.wx);if(hs!==as&&(hs>as?g.h:g.a)===wid)break}
  if(hs===as)hs++;if((hs>as?g.h:g.a)!==wid)[hs,as]=[as,hs];return [hs,as]}
const cmGTag=(g,id)=>{const o=g.h===id?g.a:g.h,T0=LG.teams[o];return `${g.neutral?'vs':g.h===id?'vs':'at'} ${T0.abbr}`};
/* every schedule action: validation, the change, the log line and the undo payload */
function cmGameAct(act,wi,id,x){
  const L=LG,g=cmGameOf(wi,id),me=L.teams[id];x=x||{};
  if(act!=='add'){if(!g)return 'No game that week.';if(cmLocked(wi,g))return 'That game is played or in progress.'}
  const who=g?`${L.teams[g.a].abbr} at ${L.teams[g.h].abbr}`:'';const wl=wi=>L.weeks[wi].label;
  if(act==='site'){const old=cmGCopy(g),v=x.v,lab=gg=>gg.neutral?'Neutral site':`${L.teams[gg.h].abbr} home`;
    const before=lab(g);if(v==='n'){if(g.neutral)return 'It’s already at a neutral site.';g.neutral=true;g.site=g.site||'Neutral site'}
    else{const h=+v;if(h!==g.h&&h!==g.a)return 'Pick a home team.';if(!g.neutral&&g.h===h)return 'Nothing to change.';if(g.h!==h){g.a=g.h;g.h=h}delete g.neutral}
    cmFix(g,wi,false);cmCommit('g',[[`${wl(wi)} · ${L.teams[g.a].abbr}–${L.teams[g.h].abbr} · site`,before,lab(g)]],{op:'g',del:[[wi,id]],put:[[wi,old]]});return ''}
  if(act==='opp'){const o=x.o,O=L.teams[o],cur=g.h===id?g.a:g.h,C=L.teams[cur];if(!O)return 'Pick an opponent.';if(o===id||o===cur)return 'Pick a different opponent.';
    const m=cmMet(id,o);if(m)return `${me.abbr} and ${O.abbr} already meet in ${m}.`;
    /* the new opponent already plays that week: the two games swap opponents, so every team keeps its game count and bye */
    const og=cmGameOf(wi,o);if(og){if(cmLocked(wi,og))return `${O.city}'s game that week is played or in progress.`;const d=og.h===o?og.a:og.h,Dt=L.teams[d];
      const m2=cmMet(cur,d);if(m2)return `The swap would give ${C.abbr} a second game with ${Dt.abbr} (${m2}).`;
      const o1=cmGCopy(g),o2=cmGCopy(og);if(g.h===cur)g.h=o;else g.a=o;if(og.h===o)og.h=cur;else og.a=cur;
      for(const z of [g,og]){delete z.pre;z.tag=null;delete z.rv;cmFix(z,wi,false)}
      cmCommit('g',[[`${wl(wi)} · ${me.abbr} opponent`,C.abbr,O.abbr],[`${wl(wi)} · ${Dt.abbr} opponent (swap)`,O.abbr,C.abbr]],{op:'g',del:[[wi,id],[wi,d]],put:[[wi,o1],[wi,o2]]});return ''}
    if(cmCount(o)+1>cmMaxG(O))return `${O.city} already has ${cmCount(o)} games (the most is ${cmMaxG(O)}).`;
    if(cmCount(cur)-1<cmMinG(C))return `${C.city} would drop to ${cmCount(cur)-1} games (the fewest is ${cmMinG(C)}).`;
    const old=cmGCopy(g);if(g.h===cur)g.h=o;else g.a=o;delete g.pre;g.tag=null;delete g.rv;cmFix(g,wi,false);
    cmCommit('g',[[`${wl(wi)} · ${me.abbr} opponent`,C.abbr,O.abbr]],{op:'g',del:[[wi,id]],put:[[wi,old]]});return ''}
  if(act==='week'){const w2=x.w;if(!cmOpenWk(w2))return 'Pick a week that hasn’t been played.';if(w2===wi)return 'It’s already that week.';
    for(const t of [g.h,g.a])if(cmGameOf(w2,t))return `${L.teams[t].city} already plays in ${wl(w2)}.`;
    const old=cmGCopy(g);L.weeks[wi].games=L.weeks[wi].games.filter(z=>z!==g);L.weeks[w2].games.push(g);cmFix(g,w2,false);
    if(L.hcWeek===wi&&g.h===L.user&&!L.weeks[wi].games.some(z=>z.h===L.user))L.hcWeek=w2;
    cmCommit('g',[[`${who} · week`,wl(wi),wl(w2)]],{op:'g',del:[[w2,id]],put:[[wi,old]]});return ''}
  if(act==='add'){const o=x.o,O=L.teams[o];if(!cmOpenWk(wi))return 'Pick a week that hasn’t been played.';if(!O||o===id)return 'Pick an opponent.';
    if(cmGameOf(wi,id))return `${me.city} already plays in ${wl(wi)}.`;if(cmGameOf(wi,o))return `${O.city} already plays in ${wl(wi)}.`;
    const m=cmMet(id,o);if(m)return `${me.abbr} and ${O.abbr} already meet in ${m}.`;
    for(const T0 of [me,O])if(cmCount(T0.id)+1>cmMaxG(T0))return `${T0.city} already has ${cmCount(T0.id)} games (the most is ${cmMaxG(T0)}).`;
    const h=x.home==='o'?o:id,a=h===id?o:id,ng={h,a,hs:null,as:null,wx:'Clear',slot:'Afternoon',tag:null,rival:false};if(x.home==='n'){ng.neutral=true;ng.site='Neutral site'}
    L.weeks[wi].games.push(ng);cmFix(ng,wi,false);
    cmCommit('g',[[`${wl(wi)} · game added`,'—',`${L.teams[a].abbr} at ${L.teams[h].abbr}${ng.neutral?' (neutral)':''}`]],{op:'g',del:[[wi,id]]});return ''}
  if(act==='del'){for(const t of [g.h,g.a]){const T0=L.teams[t];if(cmCount(t)-1<cmMinG(T0))return `${T0.city} would drop to ${cmCount(t)-1} games (the fewest is ${cmMinG(T0)}).`}
    if(L.live&&(g.h===L.user||g.a===L.user)&&wi===L.week)return 'That game is in progress.';
    const old=cmGCopy(g);L.weeks[wi].games=L.weeks[wi].games.filter(z=>z!==g);
    cmCommit('g',[[`${wl(wi)} · game removed`,who,'—']],{op:'g',put:[[wi,old]]});return ''}
  if(act==='res'){const old=cmGCopy(g);let hs,as;
    if(x.clear){if(!g.pre)return 'No result is set.';const b=`${g.pre.hs}–${g.pre.as}`;delete g.pre;cmCommit('g',[[`${wl(wi)} · ${who} · result`,b,'Played normally']],{op:'g',del:[[wi,id]],put:[[wi,old]]});return ''}
    if(x.win!=null){if(x.win!==g.h&&x.win!==g.a)return 'Pick a winner.';[hs,as]=cmSimWin(g,x.win)}
    else{hs=x.hs;as=x.as;if(!Number.isInteger(hs)||!Number.isInteger(as)||hs<0||as<0||hs>99||as>99)return 'Scores: whole numbers from 0 to 99.';if(hs===as)return 'College games can’t end in a tie.';
      if(hs===1||as===1)return 'A team can’t score exactly 1 point.'}
    const b=g.pre?`${g.pre.hs}–${g.pre.as}`:'Unplayed';g.pre={hs,as};
    cmCommit('g',[[`${wl(wi)} · ${who} · result`,b,`${L.teams[g.a].abbr} ${as}, ${L.teams[g.h].abbr} ${hs}`]],{op:'g',del:[[wi,id]],put:[[wi,old]]});return ''}
  return 'Unknown action.'}
function cmSchedHTML(){
  const L=LG,id=CM_UI.st!=null&&L.teams[CM_UI.st]?CM_UI.st:L.user,t=L.teams[id],n=cmCount(id);let byes=0;
  if(L.phase!=='regular'||L.week>=L.R)return `<div class="card"><div class="h2">Schedule</div><p class="note">${L.phase==='offseason'?`The ${L.season+1} schedule is built when the new season starts. Conference moves and league rules set now are used then.`:'The regular season is over. Postseason games are set by the standings and rankings.'}</p></div>`;
  const rows=[];for(let wi=0;wi<L.R;wi++){const g=cmGameOf(wi,id),w=L.weeks[wi];if(!g){byes++;rows.push(`<div class="lrow cm-gw bye"><span class="l"><span class="cm-wk">${esc(w.label.replace('Week ','Wk '))}</span><span class="note">Bye</span></span>${cmOpenWk(wi)?`<button class="btn sm ghost" data-add="${wi}">Add game</button>`:''}</div>`);continue}
    const o=L.teams[g.h===id?g.a:g.h],done=g.hs!=null,won=done&&winner(g)===id,lk=cmLocked(wi,g);
    rows.push(`<div class="lrow cm-gw${lk?' lk':''}"><span class="l"><span class="cm-wk">${esc(w.label.replace('Week ','Wk '))}</span>${badge(o,'sm')}<span><b>${g.neutral?'vs':g.h===id?'vs':'at'} ${esc(o.city)}</b>${g.tag?` <small class="note">${esc(g.tag)}</small>`:''}<br><small class="note">${done?`<span class="${won?'res-w':'res-l'}">${won?'W':'L'} ${Math.max(g.hs,g.as)}–${Math.min(g.hs,g.as)}</span>`:g.pre?`<span class="cm-pend">Result set: ${(g.h===id?g.pre.hs:g.pre.as)>(g.h===id?g.pre.as:g.pre.hs)?'W':'L'} ${Math.max(g.pre.hs,g.pre.as)}–${Math.min(g.pre.hs,g.pre.as)}</span>`:g.neutral?esc(g.site||'Neutral site'):g.h===id?'Home':'Away'}${isConfGame(g)?' · Conf':''}</small></span></span>${lk?'':`<button class="btn sm ghost" data-gw="${wi}" aria-label="Edit ${esc(w.label)}">${CM_ICO.edit}Edit</button>`}</div>`)}
  return `<div class="card"><div class="h2">Schedule</div><p class="note">Upcoming games: opponent, site, week, results. Each team keeps one game a week, at least one bye and ${cmMinG(t)}–${cmMaxG(t)} games.</p>
    <div class="cm-fl">${cmTeamSel('cmST',id)}</div>
    <div class="cm-sum"><span><em>Games</em><b>${n}</b></span><span><em>Byes</em><b>${byes}</b></span><span><em>Record</em><b>${recStr(t)}</b></span><span><em>Conf</em><b>${t.rec.cw}–${t.rec.cl}</b></span></div>
    <div class="list cm-list">${rows.join('')}</div></div>`}
function openCmGame(wi,id){
  const L=LG,g=cmGameOf(wi,id);if(!g){rerender();return}const H=L.teams[g.h],A=L.teams[g.a],me=L.teams[id],cur=g.h===id?g.a:g.h;
  const frees=cmTeamsSorted().filter(t=>t.id!==id&&t.id!==cur&&!cmMet(id,t.id)).map(t=>{const og=cmGameOf(wi,t.id),d=og?L.teams[og.h===t.id?og.a:og.h]:null;return [t,d]}).filter(([t,d])=>d?!cmLocked(wi,cmGameOf(wi,t.id)):cmCount(t.id)<cmMaxG(t));
  const wks=[];for(let w=L.week;w<L.R;w++)if(w!==wi&&!cmGameOf(w,g.h)&&!cmGameOf(w,g.a))wks.push(w);
  const site=g.neutral?'n':String(g.h);
  openModal(`<div class="cm-ed" id="cmEd"><div class="eyebrow">Commissioner · ${esc(L.weeks[wi].label)}${typeof gDate==='function'?' · '+esc(dateStr(gDate(L,g,wi))):''}</div>
    <div class="cm-mu"><span class="cm-mt">${badge(A,'lg')}<b>${esc(A.city)}</b><small>${recStr(A)}</small></span><span class="cm-at">${g.neutral?'VS':'AT'}</span><span class="cm-mt">${badge(H,'lg')}<b>${esc(H.city)}</b><small>${recStr(H)}</small></span></div>
    ${g.pre?`<p class="note cm-pre">Result set: <b>${esc(A.abbr)} ${g.pre.as}, ${esc(H.abbr)} ${g.pre.hs}</b>. It goes in the books when ${esc(L.weeks[wi].label)} is played${g.h===L.user||g.a===L.user?' (if you play this game yourself, your result counts)':''}.</p>`:''}
    <section class="cm-sec"><div class="cm-h">Site</div>${cmSeg('site',[[String(A.id),esc(A.abbr)+' home'],[String(H.id),esc(H.abbr)+' home'],['n','Neutral']],site)}</section>
    <section class="cm-sec"><div class="cm-h">Result <small>Sim it with a winner, or type the score</small></div>
      <div class="btns"><button class="btn sm ghost" data-win="${A.id}">${esc(A.abbr)} wins</button><button class="btn sm ghost" data-win="${H.id}">${esc(H.abbr)} wins</button>${g.pre?'<button class="btn sm ghost" id="cmResX">Clear result</button>':''}</div>
      <div class="cm-sco"><label class="cm-f"><span>${esc(A.abbr)}</span><input type="number" inputmode="numeric" min="0" max="99" id="cmSA" value="${g.pre?g.pre.as:''}"></label><label class="cm-f"><span>${esc(H.abbr)}</span><input type="number" inputmode="numeric" min="0" max="99" id="cmSH" value="${g.pre?g.pre.hs:''}"></label><button class="btn sm" id="cmSGo">Set score</button></div></section>
    <section class="cm-sec"><div class="cm-h">Opponent for ${esc(me.abbr)} <small>If the new opponent already plays that week, the two games swap opponents so every team keeps its game count</small></div><div class="cm-mvr"><select id="cmOpp" aria-label="New opponent">${frees.map(([t,d])=>`<option value="${t.id}">${esc(t.city)} (${esc(t.abbr)})${d?` · swap with ${esc(d.abbr)}`:` · open, ${cmCount(t.id)} games`}</option>`).join('')}</select><button class="btn sm ghost" id="cmOppGo"${frees.length?'':' disabled'}>Change</button></div></section>
    <section class="cm-sec"><div class="cm-h">Week <small>Weeks both teams have open</small></div><div class="cm-mvr"><select id="cmWk" aria-label="Move to week">${wks.map(w=>`<option value="${w}">${esc(L.weeks[w].label)}</option>`).join('')||'<option value="-1">No open week</option>'}</select><button class="btn sm ghost" id="cmWkGo"${wks.length?'':' disabled'}>Move</button></div></section>
    <p class="cm-err" id="cmErr" role="alert" hidden></p>
    <div class="btns cta cm-act"><button class="btn ghost cm-danger" id="cmGDel">Remove game</button><button class="btn ghost" id="cmGX">Done</button></div></div>`,true);
  const done=(e,msg,keep)=>{if(e){cmErr(e);return}toast(msg);if(keep)openCmGame(keep[0],keep[1]);else{closeModal();rerender()}};
  const S={site};cmBindForm($('#cmEd'),S,{},()=>done(cmGameAct('site',wi,id,{v:S.site}),'Site changed · logged',[wi,id]));
  document.querySelectorAll('[data-win]').forEach(b=>b.onclick=()=>done(cmGameAct('res',wi,id,{win:+b.dataset.win}),'Result set · logged',[wi,id]));
  on('cmResX',()=>done(cmGameAct('res',wi,id,{clear:1}),'Result cleared',[wi,id]));
  on('cmSGo',()=>{const a=$('#cmSA').value.trim(),h=$('#cmSH').value.trim();if(!/^\d{1,2}$/.test(a)||!/^\d{1,2}$/.test(h)){cmErr('Type both scores (0 to 99).');return}done(cmGameAct('res',wi,id,{hs:+h,as:+a}),'Score set · logged',[wi,id])});
  on('cmOppGo',()=>done(cmGameAct('opp',wi,id,{o:+$('#cmOpp').value}),'Opponent changed · logged',[wi,id]));
  on('cmWkGo',()=>{const w=+$('#cmWk').value;done(cmGameAct('week',wi,id,{w}),'Game moved · logged',[w,id])});
  on('cmGDel',()=>{const b=$('#cmGDel');if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Tap again to remove';return}done(cmGameAct('del',wi,id),'Game removed · logged')});
  on('cmGX',()=>{closeModal();rerender()})}
function openCmAdd(wi,id){
  const L=LG,me=L.teams[id],frees=cmTeamsSorted().filter(t=>t.id!==id&&!cmGameOf(wi,t.id)&&cmCount(t.id)<cmMaxG(t)&&!cmMet(id,t.id)),S={home:'me'};
  openModal(`<div class="cm-ed" id="cmEd"><div class="eyebrow">Commissioner · ${esc(L.weeks[wi].label)}</div><div class="h2">Add a game for ${esc(me.city)}</div>
    <p class="note">${esc(me.abbr)} has ${cmCount(id)} games (the most is ${cmMaxG(me)}). Opponents listed are free that week and not already on the schedule.</p>
    <label class="cm-f"><span>Opponent</span><select id="cmAO">${frees.map(t=>`<option value="${t.id}">${esc(t.city)} (${esc(t.abbr)}) · ${cmCount(t.id)} games</option>`).join('')}</select></label>
    ${cmRow('Site',cmSeg('home',[['me',esc(me.abbr)+' home'],['o','Away'],['n','Neutral']],'me'))}
    <p class="cm-err" id="cmErr" role="alert" hidden></p><div class="btns cta"><button class="btn" id="cmAGo"${frees.length?'':' disabled'}>Add game</button><button class="btn ghost" id="cmAX">Cancel</button></div></div>`);
  cmBindForm($('#cmEd'),S,{});on('cmAX',closeModal);
  on('cmAGo',()=>{const e=cmGameAct('add',wi,id,{o:+$('#cmAO').value,home:S.home});if(e){cmErr(e);return}toast('Game added · logged');closeModal();rerender()})}

/* ---------- recruiting and the transfer portal ---------- */
const CM_STC={5:9900,4:9300,3:8450,2:7600};
function cmRecruitHTML(){
  const R=typeof rcEnsure==='function'?rcEnsure(LG):null,q=CM_UI.rq.trim().toLowerCase();
  let rc='';
  if(!R)rc='<p class="note">No recruiting class right now. The next prospect pool opens with the new season.</p>';
  else{const hits=R.p.filter(P=>(!CM_UI.rs||rcStars(P.c)===CM_UI.rs)&&(CM_UI.rpos==='All'||POS_ORDER[P.p]===CM_UI.rpos)&&(!q||rcName(P).toLowerCase().includes(q))).sort((a,b)=>b.c-a.c);
    rc=`<div class="cm-q"><input type="search" id="cmRQ" placeholder="Search ${R.p.length.toLocaleString()} prospects" value="${esc(CM_UI.rq)}" autocomplete="off" enterkeyhint="search" aria-label="Search prospects"></div>
    <div class="chips scrollx" id="cmRS">${[[0,'All stars'],[5,'5★'],[4,'4★'],[3,'3★'],[2,'2★']].map(([v,l])=>`<button class="chipbtn" data-v="${v}" aria-pressed="${CM_UI.rs===v}">${l}</button>`).join('')}</div>
    <div class="chips scrollx" id="cmRP">${['All',...POS_ORDER].map(p=>`<button class="chipbtn" data-v="${p}" aria-pressed="${CM_UI.rpos===p}">${p}</button>`).join('')}</div>
    <div class="list cm-list">${hits.slice(0,40).map(P=>{const m=P.m>=0?LG.teams[P.m]:null;return `<button class="lrow cm-row" data-rc="${P.i}"><span class="l"><span class="num">${POS_ORDER[P.p]}</span><span><b>${esc(rcName(P))}</b> <span class="cm-stars">${'★'.repeat(rcStars(P.c))}</span><br><small class="note">${esc(rcHome(P))} · ${m?`${P.s===2?'Signed':'Committed'}: ${esc(m.abbr)}`:'Uncommitted'}</small></span></span><span class="ovr">${rcTrueOvr(P)}</span></button>`}).join('')||'<p class="note">No prospects match.</p>'}</div>
    ${hits.length>40?`<p class="note cm-more">${hits.length-40} more · search or filter.</p>`:''}`}
  return `<div class="card"><div class="h2">Recruiting</div><p class="note">Stars, ratings, position and commitments for the ${R?R.season+1:LG.season+1} class. True ratings shown.</p>${rc}</div>${cmPortalHTML()}`}
function openCmRecruit(i,keep){
  const R=LG.recruit,P=R&&R.p[i];if(!P){toast('That prospect is gone');return}
  const D=keep||{st:rcStars(P.c),p:P.p,a:P.a.slice(),d:P.d,to:P.m};const pos=POS_ORDER[D.p],ks=rcKeys(POS_ORDER[P.p]);
  /* ratings in the draft follow the draft position: keys the old position doesn't have start from the public estimate */
  const keys=rcKeys(pos),val=k=>{const j=keys.indexOf(k);if(D.a.length===keys.length&&D.pk===pos)return D.a[j];const o=ks.indexOf(k);return o>=0?P.a[o]:Math.round(rcGuess(P,k)*10)};
  if(D.pk!==pos){D.a=keys.map(val);D.pk=pos}
  const ovrD=()=>{const w=W8[pos];let s=0;for(const k in w){const j=keys.indexOf(k);s+=(j>=0?D.a[j]/10:rcGuess(P,k))*w[k]}return tOvr99(s)};
  const m=P.m>=0?LG.teams[P.m]:null,y=$('#modal').hidden?0:$('#modal').scrollTop;
  openModal(`<div class="cm-ed" id="cmEd"><div class="cm-hd"><div class="cm-hn"><div class="eyebrow">Commissioner · Prospect</div><div class="h2">${esc(rcName(P))}</div><small class="note">${esc(rcHome(P))} · ${cmHt(P.h)}, ${P.w} lb · ${m?`${P.s===2?'Signed with':'Committed to'} ${esc(m.city)}`:'Uncommitted'}</small></div><div class="cm-ovr"><em>OVR</em><b id="cmOvr">${ovrD()}</b></div></div>
    <section class="cm-sec"><div class="cm-h">Profile</div>${cmRow('Stars',cmSeg('st',[[2,'2★'],[3,'3★'],[4,'4★'],[5,'5★']],D.st))}
      <label class="cm-f"><span>Position</span><select data-f="p" id="cmRPos">${POS_ORDER.map((x,j)=>`<option value="${j}"${j===D.p?' selected':''}>${x}</option>`).join('')}</select></label>${cmRow('Dev trait',cmSeg('d',RC_DEV.map((n,j)=>[j,n]),D.d))}</section>
    <section class="cm-sec"><div class="cm-h">True ratings</div><div class="cm-rts">${keys.map((k,j)=>`<div class="cm-rt cm-k"><span class="cm-rl">${esc(attrName(pos,k))}</span><input type="range" min="10" max="50" step="1" value="${D.a[j]}" data-ra="${j}" aria-label="${esc(attrName(pos,k))}"><output>${a99(D.a[j]/10)}</output></div>`).join('')}</div></section>
    <section class="cm-sec"><div class="cm-h">Commitment <small>A commissioner commitment is signed and final</small></div><div class="cm-mvr">${cmTeamSel('cmRT',D.to>=0?D.to:-1,'Uncommitted')}</div></section>
    <p class="cm-err" id="cmErr" role="alert" hidden></p><div class="btns cta cm-act"><button class="btn" id="cmSave">Save changes</button><button class="btn ghost" id="cmCancel">Close</button></div></div>`,true);
  $('#modal').scrollTop=y;const root=$('#cmEd');
  cmBindForm(root,D,{},k=>{if(k==='p')openCmRecruit(i,D)});
  root.querySelectorAll('input[data-ra]').forEach(r=>r.oninput=()=>{D.a[+r.dataset.ra]=+r.value;r.parentNode.querySelector('output').textContent=a99(+r.value/10);$('#cmOvr').textContent=ovrD()});
  $('#cmRT').onchange=()=>{D.to=+$('#cmRT').value};
  on('cmCancel',()=>{closeModal();rerender()});
  on('cmSave',()=>{const e=cmRecruitSave(i,D);if(e){cmErr(e);return}toast('Saved · logged');closeModal();rerender()})}
function cmRecruitSave(i,D){
  const R=LG.recruit,P=R&&R.p[i];if(!P)return 'That prospect is gone.';
  if(![2,3,4,5].includes(+D.st))return 'Stars: 2 to 5.';if(!(D.p>=0&&D.p<POS_ORDER.length))return 'Pick a position.';if(![0,1,2,3].includes(+D.d))return 'Pick a dev trait.';
  const keys=rcKeys(POS_ORDER[D.p]);if(D.a.length!==keys.length||D.a.some(v=>!Number.isInteger(v)||v<10||v>50))return 'Ratings: 25 to 99.';
  if(D.to!==-1&&!LG.teams[D.to])return 'Pick a team.';
  const nm=rcName(P),rows=[],old={c:P.c,p:P.p,a:P.a.slice(),d:P.d,m:P.m,s:P.s,cw:P.cw,x:P.x.slice()},b0=R.b?R.b.slice():null,pos0=POS_ORDER[P.p];
  if(+D.st!==rcStars(P.c)){rows.push([`${nm} · stars`,rcStars(P.c)+'★',D.st+'★']);P.c=CM_STC[D.st]}
  if(+D.p!==P.p)rows.push([`${nm} · position`,pos0,POS_ORDER[D.p]]);
  const t0=rcTrueOvr(P);
  if(+D.p!==P.p||D.a.some((v,j)=>v!==P.a[j])){const before=P.a.slice();P.p=+D.p;P.a=D.a.slice();const t1=rcTrueOvr(P);if(t1!==t0||before.join()!==P.a.join())rows.push([`${nm} · ratings (overall)`,t0,t1])}
  if(+D.d!==P.d){rows.push([`${nm} · dev trait`,RC_DEV[P.d],RC_DEV[D.d]]);P.d=+D.d}
  if(D.to!==P.m){const from=P.m>=0?LG.teams[P.m].abbr:'Uncommitted';
    if(D.to<0){P.m=-1;P.s=0;P.cw=-1}else{P.m=D.to;P.s=2;P.cw=LG.week;if(rcIdx(P,D.to)<0){let mx=0;for(let j=1;j<P.x.length;j+=2)mx=Math.max(mx,P.x[j]);P.x.push(D.to,mx+10)}if(D.to===LG.user&&R.b&&!R.b.includes(P.i))R.b.unshift(P.i)}
    rows.push([`${nm} · commitment`,from,D.to<0?'Uncommitted':LG.teams[D.to].abbr+' (signed)'])}
  if(!rows.length)return 'Nothing has changed yet.';
  cmCommit('r',rows,{op:'rc',i,P:old,b:b0});return ''}
function cmPortalHTML(){
  const o=LG.off,tp=o&&o.tp;
  if(LG.phase!=='offseason'||!tp||!tp.e)return `<div class="card"><div class="h2">Transfer portal</div><p class="note">The portal windows open in the offseason (winter, then spring). Entries can be cleared or added here while a window is open.${LG.settings.portal===false?' The portal is switched off in League rules.':''}</p></div>`;
  const ids=ptPlayers(LG),open=tp.e.filter(e=>e.k===0),q=CM_UI.pq.trim().toLowerCase();
  const adds=q.length>=2?[]:null;if(adds)for(const t of LG.teams)for(const p of t.roster)if(adds.length<12&&(p.first+' '+p.last).toLowerCase().includes(q)&&!tp.e.some(e=>e.id===p.id))adds.push([p,t]);
  return `<div class="card"><div class="h2">Transfer portal · ${esc(PT_WIN[tp.w].n)}</div><p class="note">${open.length} open entries. Clearing an entry takes the player out; adding one puts him in today.</p>
    <div class="btns"><button class="btn sm ghost cm-danger" id="cmPtClr"${open.length?'':' disabled'}>Clear all entries</button></div>
    <div class="list cm-list">${open.slice(0,30).map(e=>{const p=ids.get(e.id),t=LG.teams[e.f];if(!p||!t)return '';return `<div class="lrow"><span class="l">${badge(t,'sm')}<span><b>${esc(fullName(p))}</b> <small class="note">${p.pos} · ${'★'.repeat(e.s)}</small><br><small class="note">${esc(PT_WHY[e.y]||'')}</small></span></span><button class="btn sm ghost" data-ptx="${e.id}">Clear</button></div>`}).join('')}</div>
    <div class="cm-q"><input type="search" id="cmPQ" placeholder="Add a player: search by name" value="${esc(CM_UI.pq)}" autocomplete="off" aria-label="Add a player to the portal"></div>
    <div class="list">${(adds||[]).map(([p,t])=>`<div class="lrow"><span class="l">${badge(t,'sm')}<span><b>${esc(fullName(p))}</b> <small class="note">${p.pos} · ${esc(t.abbr)}</small></span></span><button class="btn sm ghost" data-pta="${p.id}">Add</button></div>`).join('')}</div></div>`}
function cmPortal(act,pid){
  const tp=LG.off&&LG.off.tp;if(!tp||!tp.e)return 'The portal is closed.';
  if(act==='clr'){const es=tp.e.filter(e=>e.k===0);if(!es.length)return 'No open entries.';tp.e=tp.e.filter(e=>e.k!==0);cmCommit('r',[['Transfer portal · cleared',es.length+' entries','0']],{op:'pt',es:JSON.parse(JSON.stringify(es))});return ''}
  if(act==='x'){const e=tp.e.find(x=>x.id===pid&&x.k===0);if(!e)return 'He is not in the portal.';const f=cmFind(pid);tp.e=tp.e.filter(x=>x!==e);cmCommit('r',[[`${f?fullName(f.p):'Player'} · transfer portal`,'In the portal','Cleared']],{op:'pt',es:[JSON.parse(JSON.stringify(e))]});return ''}
  if(act==='add'){const f=cmFind(pid);if(!f)return 'That player is gone.';if(tp.e.some(x=>x.id===pid))return 'He is already in the portal.';if(LG.rtg&&pid===LG.rtg.pid)return 'Your Road to Glory player stays put.';
    const e=ptEntry(LG,f.p,f.t,0,tp.w);e.d=Math.max(1,tp.day||0);tp.e.push(e);cmCommit('r',[[`${fullName(f.p)} · ${f.t.abbr} ${f.p.pos} · transfer portal`,'On the roster','In the portal']],{op:'pt',add:pid});return ''}
  return 'Unknown action.'}

/* ---------- league rules ---------- */
function cmSet(k,v,lab,fmt){const s=LG.settings,b=s[k];if(b===v)return;fmt=fmt||(x=>x==null?'Default':String(x));s[k]=v;cmCommit('l',[[lab,fmt(b),fmt(v)]],{op:'set',f:{[k]:b===undefined?null:b}})}
function cmRealOK(){const L=LG;if(L.kind!=='ncaa'||L.season!==2026||L.phase!=='regular'||L.week!==0)return false;for(const w of L.weeks)for(const g of w.games)if(g.hs!=null)return false;return true}
function cmLeagueHTML(){
  const s=LG.settings,po=cmPoN(),inj=s.injuries!==false&&s.injLg!==false,poNow=!LG.cfp&&LG.phase==='regular',cgNow=LG.phase==='regular'&&LG.week<LG.R;
  const tg=(id,on,lab)=>`<div class="seg tg" id="${id}"><button data-v="${on?0:1}" role="switch" aria-checked="${!!on}" aria-label="${esc(lab)}"><i></i><span class="vh">${on?'On':'Off'}</span></button></div>`;
  const sg=(id,opts,val)=>`<div class="seg${opts.length>3?' many':''}" id="${id}">${opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${String(v)===String(val)}">${l}</button>`).join('')}</div>`;
  const real=!!LG.realSeason,rok=cmRealOK();
  return `<div class="set-wrap cm-lg"><section class="card set"><div class="h2">Gameplay</div>
     ${cmRow('Quarter length',sg('cmQL',[[120,'2 min'],[180,'3 min'],[300,'5 min']],s.qlen))}
     ${cmRow('Difficulty',sg('cmDf',[[0,'Rookie'],[1,'Varsity'],[2,'All-American'],[3,'Heisman']],s.diff))}
     ${cmRow('Sliders','<button class="btn sm ghost" id="cmSl">Open sliders</button>','QB accuracy, run blocking, coverage, tackling and injury rate (Settings › Gameplay)')}</section>
   <section class="card set"><div class="h2">Rules</div>
     ${cmRow('Injuries',tg('cmInj',inj,'Injuries'),'Off: nobody in the league gets hurt, in games or sims')}
     ${cmRow('Transfer portal',tg('cmPt',s.portal!==false,'Transfer portal'),'Off: the winter and spring windows open with no entries')}
     ${cmRow('Coaches can be fired',tg('cmFire',!s.noFire,'Coaches can be fired'),'Off: no firings, midseason or after the season (you included)')}
     ${cmRow('Playoff size',sg('cmPo',[[4,'4 teams'],[12,'12 teams'],[16,'16 teams']],po),poNow?'Used when the field is picked this season':'Used from next season (this year’s field is set)')}
     ${cmRow('Conference title games',tg('cmCg',s.ccg!==false,'Conference title games'),'Off: the standings leader is champion'+(cgNow?'':' · from next season'))}</section>
   ${typeof cfeLeagueHTML==='function'?cfeLeagueHTML():''}
   <section class="card set"><div class="h2">Schedule</div>
     ${cmRow('2026 schedule',sg('cmRS',[['real','Real 2026'],['gen','Generated']],real?'real':'gen'),rok?'Switching rebuilds the 2026 schedule before kickoff':LG.kind!=='ncaa'?'Real schedules need the college league':'Set before the first game of 2026. Later seasons use the generator with the pack’s rules (rivalries, protected games, home-and-home).')}
     ${rok?'':'<p class="note">Schedules keep working after edits: game moves, adds and removes stay inside these rules, and next season is built fresh by the generator.</p>'}</section></div>`}
function cmBindLeague(){
  const s=LG.settings,seg=(id,f)=>{const e=document.getElementById(id);if(e)e.querySelectorAll('button').forEach(b=>b.onclick=()=>{f(b.dataset.v);rerender()})};
  seg('cmQL',v=>cmSet('qlen',+v,'Quarter length',x=>x/60+' min'));
  seg('cmDf',v=>cmSet('diff',+v,'Difficulty',x=>['Rookie','Varsity','All-American','Heisman'][x|0]));
  seg('cmInj',v=>{const on=v==='1',b={injuries:s.injuries===undefined?null:s.injuries,injLg:s.injLg===undefined?null:s.injLg};s.injuries=on;s.injLg=on;cmCommit('l',[['Injuries',on?'Off':'On',on?'On':'Off']],{op:'set',f:b})});
  seg('cmPt',v=>cmSet('portal',v==='1','Transfer portal',x=>x===false?'Off':'On'));
  seg('cmFire',v=>cmSet('noFire',v!=='1','Coaches can be fired',x=>x?'No':'Yes'));
  seg('cmPo',v=>cmSet('poN',+v,'Playoff size',x=>(x||12)+' teams'));
  seg('cmCg',v=>cmSet('ccg',v==='1','Conference title games',x=>x===false?'Off':'On'));
  seg('cmRS',v=>{const want=v==='real';if(want===!!LG.realSeason)return;if(!cmRealOK()){toast('The 2026 schedule can only be switched before the first game');return}
    openModal(`<div class="cm-conf"><div class="eyebrow">Commissioner · Schedule</div><div class="h2">${want?'Use the real 2026 schedule?':'Use a generated schedule?'}</div><p class="note">The 2026 schedule is rebuilt now, before any game is played. This change can’t be undone.</p><p class="cm-err" id="cmErr" role="alert" hidden></p><div class="btns cta"><button class="btn" id="cmYes">Rebuild schedule</button><button class="btn ghost" id="cmNo">Cancel</button></div></div>`);
    on('cmNo',closeModal);on('cmYes',()=>{const e=cmRealSwitch(want);if(e){cmErr(e);return}closeModal();rerender();toast('Schedule rebuilt · logged')})});
  if(typeof cfeLeagueBind==='function')cfeLeagueBind();   /* 04m: CFP rankings and field */
  on('cmSl',()=>{SET_OPEN.add('play');showHub('settings');setTimeout(()=>{const e=document.querySelector('#set-play .sr-h');if(e)e.scrollIntoView({block:'start'})},60)})}
function cmRealSwitch(want){
  const L=LG;if(!cmRealOK())return 'Only before the first game of 2026.';
  if(want){let ok=false;try{ok=typeof realSeasonStart==='function'&&realSeasonStart(L,null,{fresh:true})}catch(e){console.error(e)}if(!ok)return 'No real schedule is saved. Import the roster pack with its schedule first (Settings › Rosters & data).'}
  else{L.weeks=[];delete L.realSeason;buildSchedule(L);L.week=0}
  invalidate();updateRankings(L);if(typeof setHomecoming==='function'&&!want)setHomecoming(L);
  cmCommit('l',[['2026 schedule',want?'Generated':'Real 2026',want?'Real 2026':'Generated']],null);return ''}

/* ---------- log ---------- */
function cmLogHTML(){
  const c=cmState(),k=CM_UI.lk,all=c.log.slice().reverse().filter(e=>k==='all'||e[2]===k),eds=Object.keys(c.ed).sort();
  return `<div class="card"><div class="h2">Commissioner log</div><p class="note">${c.log.length} change${c.log.length===1?'':'s'} logged${eds.length?` · seasons with edits: ${eds.join(', ')}`:''}. Newest first.</p>
    <div class="chips scrollx" id="cmLK">${[['all','All'],...Object.entries(CM_KIND)].map(([v,l])=>`<button class="chipbtn" data-v="${v}" aria-pressed="${k===v}">${l}</button>`).join('')}</div>
    <div class="cm-log">${all.slice(0,CM_UI.lmax).map(e=>`<div class="cm-le${c.u&&e[6]===c.u.g?' last':''}"><div class="cm-lw"><span>${e[0]} · ${esc(e[1])}</span><span class="tag">${CM_KIND[e[2]]||''}</span></div><div class="cm-lt">${esc(e[3])}</div><div class="cm-lba"><s>${esc(e[4])}</s><span aria-hidden="true">→</span><b>${esc(e[5])}</b></div></div>`).join('')||'<p class="note">Nothing logged yet. Every edit you make shows up here.</p>'}</div>
    ${all.length>CM_UI.lmax?`<div class="btns"><button class="btn sm ghost" id="cmLMore">Show more</button></div>`:''}</div>`}

/* ---------- the hub ---------- */
function hubCommish(){
  if(!cmOn())return `<div class="card"><div class="h2">Commissioner</div><p class="note">Commissioner mode is off. Turn it on in Settings › Commissioner.</p></div>`;
  const c=cmState(),u=c.u,last=u?c.log.filter(e=>e[6]===u.g):[],eds=Object.keys(c.ed).length;
  return `<div class="card cm-top"><div class="cm-tt"><div><div class="eyebrow">Commissioner · ${LG.season} · ${esc(cmWk())}</div><div class="h2">League office</div></div>
      <button class="btn sm ghost cm-undo" id="cmUndo"${u&&last.length?'':' disabled'} aria-label="Undo last change">${CM_ICO.undo}<span>Undo</span></button></div>
    <p class="note cm-last">${u&&last.length?`Last change: <b>${esc(last[0][3])}</b> ${esc(last[0][4])} → ${esc(last[0][5])}${last.length>1?` (+${last.length-1} more)`:''}`:c.log.length?'The last change can’t be undone (only the most recent one can, once).':'No edits yet. Every change is logged with the season and week.'}${eds?` · ${eds} season${eds>1?'s':''} edited`:''}</p>
    <div class="chips scrollx cm-tabs" id="cmTabs" role="tablist">${CM_TABS.map(([k,l])=>`<button class="chipbtn" role="tab" data-v="${k}" aria-pressed="${CM_UI.v===k}">${l}${k==='log'&&c.log.length?` <small>${c.log.length}</small>`:''}</button>`).join('')}</div></div>`
  +(({players:cmPlayersHTML,teams:cmTeamsHTML,sched:cmSchedHTML,recruit:cmRecruitHTML,league:cmLeagueHTML,log:cmLogHTML})[CM_UI.v]||cmPlayersHTML)()}
function cmBind(){
  if(!cmOn())return;
  document.querySelectorAll('#cmTabs button').forEach(b=>b.onclick=()=>{CM_UI.v=b.dataset.v;rerender()});
  on('cmUndo',()=>{const e=cmUndo();toast(e||'Undone');rerender()});
  const chips=(id,k,num)=>document.querySelectorAll(`#${id} button`).forEach(b=>b.onclick=()=>{CM_UI[k]=num?+b.dataset.v:b.dataset.v;rerender()});
  const list=(id,f)=>{const el=document.getElementById(id);if(el)el.onclick=e=>{const b=e.target.closest('[data-pid],[data-tid],[data-rc],[data-gw],[data-add],[data-ptx],[data-pta]');if(b)f(b)}};
  const bindPlayerList=()=>list('cmList',b=>{if(b.dataset.pid)openCmPlayer(+b.dataset.pid)});
  if(CM_UI.v==='players'){const q=$('#cmQ');if(q)q.oninput=()=>{CM_UI.q=q.value;$('#cmList').innerHTML=cmPlayerRows()};
    const tm=$('#cmTm');if(tm)tm.onchange=()=>{CM_UI.tm=+tm.value;$('#cmList').innerHTML=cmPlayerRows()};
    chips('cmPos','pos');bindPlayerList();on('cmWalk',openCmWalkOn)}
  if(CM_UI.v==='teams'){const q=$('#cmTQ');if(q)q.oninput=()=>{CM_UI.tq=q.value;const y=$('#hubScroll').scrollTop;rerender();const n=$('#cmTQ');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}$('#hubScroll').scrollTop=y};
    const tc=$('#cmTC');if(tc)tc.onchange=()=>{CM_UI.tc=+tc.value;rerender()};
    list('cmTList',b=>openCmTeam(+b.dataset.tid))}
  if(CM_UI.v==='sched'){const st=$('#cmST');if(st)st.onchange=()=>{CM_UI.st=+st.value;rerender()};const id=CM_UI.st!=null&&LG.teams[CM_UI.st]?CM_UI.st:LG.user;
    document.querySelectorAll('[data-gw]').forEach(b=>b.onclick=()=>openCmGame(+b.dataset.gw,id));document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>openCmAdd(+b.dataset.add,id))}
  if(CM_UI.v==='recruit'){const q=$('#cmRQ');if(q)q.onchange=q.onsearch=()=>{CM_UI.rq=q.value;rerender()};chips('cmRS','rs',true);chips('cmRP','rpos');
    document.querySelectorAll('[data-rc]').forEach(b=>b.onclick=()=>openCmRecruit(+b.dataset.rc));
    const pq=$('#cmPQ');if(pq)pq.onchange=pq.onsearch=()=>{CM_UI.pq=pq.value;rerender()};
    on('cmPtClr',()=>{const b=$('#cmPtClr');if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Tap again to clear all';return}toast(cmPortal('clr')||'Portal cleared · logged');rerender()});
    document.querySelectorAll('[data-ptx]').forEach(b=>b.onclick=()=>{toast(cmPortal('x',+b.dataset.ptx)||'Entry cleared · logged');rerender()});
    document.querySelectorAll('[data-pta]').forEach(b=>b.onclick=()=>{toast(cmPortal('add',+b.dataset.pta)||'Added to the portal · logged');rerender()})}
  if(CM_UI.v==='league')cmBindLeague();
  if(CM_UI.v==='log'){chips('cmLK','lk');on('cmLMore',()=>{CM_UI.lmax+=60;rerender()})}
}

/* ---------- playoff brackets other than the 12-team format (03 buildPost plays them) ---------- */
function cmBracketHTML(N){
  const L=LG,c=L.cfp&&(L.cfp.n||12)===N?L.cfp:null,P=c||projectCFP(L),s=(P.seeds||[]).slice(0,N);
  if(s.length<N)return '<div class="card"><p class="note">The bracket appears once the season has rankings.</p></div>';
  const W=g=>g&&g.hs!=null?winner(g):null,seed=id=>s.indexOf(id)+1||'';
  const tm=(id,sc,w,l)=>{if(id==null)return '<div class="bt tbd"><span class="sd"></span><span class="nm">TBD</span></div>';const t=T(id);return `<div class="bt ${w?'w':''} ${l?'l':''} ${id===L.user?'me':''}" data-team="${id}" style="--c1:${t.c1}"><span class="sd">${seed(id)}</span>${badge(t,'sm')}<span class="nm">${esc(t.city)}</span><b>${sc==null?'':sc}</b></div>`};
  const gm=(g,a,b,lab)=>{const d=g&&g.hs!=null,x=g?g.h:a,y=g?g.a:b,sx=d?(x===g.h?g.hs:g.as):null,sy=d?(y===g.h?g.hs:g.as):null;return `<div class="bmatch">${lab?`<div class="blab">${esc(lab)}</div>`:''}${tm(x,sx,d&&sx>sy,d&&sx<sy)}${tm(y,sy,d&&sy>sx,d&&sy<sx)}</div>`};
  const cc=c||{r1:[],qf:[],sf:[],final:null},col=(h,arr)=>`<div class="bcol"><div class="bhead">${h}</div><div class="bms">${arr.join('')}</div></div>`;let cols='';
  if(N===16){const r1=[0,7,3,4,1,6,2,5].map(j=>gm(cc.r1[j],s[j],s[15-j],`#${j+1} vs #${16-j}`));
    const qp=[[0,7],[3,4],[1,6],[2,5]],qi=[0,3,1,2],qf=qp.map(([a,b],k)=>gm(cc.qf[qi[k]],W(cc.r1[a]),W(cc.r1[b]),'Quarterfinal'));
    const sf=[0,1].map(k=>gm(cc.sf[k],W(cc.qf[k?1:0]),W(cc.qf[k?2:3]),'Semifinal'));cols=col('First round',r1)+col('Quarterfinals',qf)+col('Semifinals',sf)}
  else{const sf=[0,1].map(k=>gm(cc.sf[k],s[k],s[3-k],k?'#2 vs #3':'#1 vs #4'));cols=col('Semifinals',sf)}
  const fin=gm(cc.final,W(cc.sf[0]),W(cc.sf[1]),'National Championship'),champ=L.champ!=null&&c?T(L.champ):null;
  return `<div class="card cfp"><div class="setrow"><div><div class="eyebrow">${c?L.season+' College Football Playoff':'Projected · '+N+'-team format'}</div><div class="h2">College Football Playoff</div></div>${champ?`<div class="champ" style="--c1:${champ.c1}">${badge(champ,'lg')}<div><small>National champion</small><b>${esc(champ.city)}</b></div></div>`:''}</div>${typeof cfePlayoffBar==='function'?cfePlayoffBar():''}
    <div class="bracket2">${cols}<div class="bcol fin"><div class="bhead">Championship</div><div class="bms">${fin}</div></div></div>
    <p class="note">${N===4?'Commissioner rule: four teams, the top four of the final rankings, no automatic bids. Semifinals, then the title game.':'Commissioner rule: sixteen teams. Conference champions get the automatic bids the 12-team format gives, the highest-ranked teams fill the field, and seeds 1–8 host first-round games on campus.'}${typeof cfeNote==='function'?cfeNote():''}</p></div>${L.fcsp?fcsBracket():''}`}
