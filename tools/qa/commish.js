/* Commissioner mode (04l, step 8B): the Settings switch and its one-time confirmation; a player's ratings edited in the
   player editor (OVR follows); a forced transfer on both rosters; a team colour change in the live score bug; a forced
   result (sim with a winner, and a typed score) going through the normal week into records, standings and the AP poll;
   a prospect's stars and commitment; undo (a player edit and a schedule change); the log line for every edit; a save
   round trip (reload, Continue) keeping every edit; a conference move that takes effect next season with a legal schedule
   (the season simulated through the offseason with a 16-team playoff and nobody fired); History flags; old saves (the
   current save stripped of every commissioner field, and with --base an older build's save code) still loading.
   NODE_PATH=$(npm root -g) node tools/qa/commish.js [web/index.html] [TEAM] [--base old.html]                       */
const Q=require('./_boot');
const argv=process.argv.slice(2),bi=argv.indexOf('--base'),BASE=bi>=0?argv.splice(bi,2)[1]:null,PAGE=argv[0],TEAM=argv[1]||'UGA';
const fails=[],ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'ok   ':'FAIL ')+m)};
(async()=>{const b=await Q.launch(),errs=[];const p=await Q.newPage(b,844,390,errs);
await p.goto(Q.pageURL(PAGE));await p.waitForTimeout(400);
await Q.startDynasty(p,TEAM);
await p.evaluate(()=>{LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.uniReveal=false;LG.event=null;try{KV.set('gl.tourDone','1')}catch(e){}});

/* 1. the switch: a confirmation the first time, More › Commissioner appears, off hides it, on again asks nothing */
const m=await p.evaluate(()=>{const o={},sw=()=>document.querySelector('#cmModeSw button'),more=()=>NAV.find(n=>n[0]==='more')[2].includes('commish');
  showHub('settings');o.sw=!!sw();o.hidden0=!more();sw().click();o.confirm=!document.querySelector('#modal').hidden&&!!document.querySelector('#cmYes');
  o.notYet=LG.settings.commish!==true;document.querySelector('#cmYes').click();o.on=LG.settings.commish===true&&more()&&!!document.querySelector('#sub-commish');
  sw().click();o.off=LG.settings.commish===false&&!more()&&!document.querySelector('#sub-commish');
  sw().click();o.again=LG.settings.commish===true&&document.querySelector('#modal').hidden;
  showHub('commish');o.hub=!!document.querySelector('.cm-top')&&CM_TABS.every(([k])=>document.querySelector(`#cmTabs [data-v="${k}"]`));return o});
ok(m.sw&&m.hidden0,'Settings has the Commissioner switch; the tab is hidden while off');
ok(m.confirm&&m.notYet,'turning it on asks for confirmation first');
ok(m.on,'confirmed: commissioner on, More › Commissioner tab shown');
ok(m.off,'switching off hides the tab');ok(m.again,'switching on again needs no second confirmation');ok(m.hub,'hub renders with its six panels');

/* 2. ratings in the player editor (search → row → sliders → save): OVR follows, the log has each field and the overall */
const r=await p.evaluate(()=>{const o={},u=T(LG.user),qb=starters(u,'QB')[0];o.ovr0=ovr99(qb);o.acc0=qb.acc;o.thr0=qb.thr;
  CM_UI.v='players';CM_UI.tm=-1;CM_UI.pos='All';showHub('commish');const q=document.querySelector('#cmQ');q.value=qb.first+' '+qb.last;q.dispatchEvent(new Event('input'));
  const row=document.querySelector(`#cmList [data-pid="${qb.id}"]`);o.row=!!row;row.click();o.ed=!!document.querySelector('#cmEd');
  for(const [k,d] of [['acc',-8],['thr',-6]]){const s=document.querySelector(`#cmEd input[data-r="${k}"]`);s.value=Math.max(10,Math.round(qb[k]*10)+d);s.dispatchEvent(new Event('input'))}
  o.preview=+document.querySelector('#cmOvr').textContent;o.unsaved=qb.acc===o.acc0;document.querySelector('#cmSave').click();
  o.acc1=qb.acc;o.thr1=qb.thr;o.ovr1=ovr99(qb);const L=LG.cm.log;o.lines=L.filter(e=>e[2]==='p'&&e[3].includes(qb.last)).map(e=>e[3].split(' · ').pop()+' '+e[4]+'→'+e[5]);o.week=L[L.length-1][1];o.season=L[L.length-1][0];return o});
ok(r.row&&r.ed,'player search finds him and opens the editor');ok(r.unsaved,'nothing changes before Save');
ok(Math.abs(r.acc1-r.acc0-(-.8))<.051&&Math.abs(r.thr1-r.thr0-(-.6))<.051,`ratings saved (accuracy ${r.acc0}→${r.acc1}, power ${r.thr0}→${r.thr1})`);
ok(r.ovr1<r.ovr0&&r.preview===r.ovr1,`OVR recomputes ${r.ovr0}→${r.ovr1} (live preview ${r.preview})`);
ok(r.lines.length===3&&r.lines.some(x=>/^Overall/.test(x))&&r.season>=2026&&!!r.week,'log: two ratings and the overall, with season and week: '+r.lines.join(', '));

/* 3. forced transfer from the editor: off one roster, on the other (data and the Players list filtered by team) */
const t=await p.evaluate(()=>{const o={},X=LG.teams.find(t=>t.id!==LG.user&&!isFCS(t)&&depth(t,'WR').length>STARTERS.WR+1),D=LG.teams.find(t=>t.id!==LG.user&&t!==X&&!isFCS(t)&&t.roster.length<CM_CAP);
  const pl=depth(X,'WR').slice(-1)[0];o.n0=[X.roster.length,D.roster.length];openCmPlayer(pl.id);const s=document.querySelector('#cmTo');s.value=String(D.id);document.querySelector('#cmXfer').click();
  o.onD=D.roster.includes(pl);o.offX=!X.roster.includes(pl);o.n1=[X.roster.length,D.roster.length];o.num=pl.num>0;
  closeModal();CM_UI.q=pl.last;CM_UI.tm=D.id;showHub('commish');o.listD=!!document.querySelector(`#cmList [data-pid="${pl.id}"]`);CM_UI.tm=X.id;showHub('commish');o.listX=!document.querySelector(`#cmList [data-pid="${pl.id}"]`);
  CM_UI.q='';CM_UI.tm=-1;const e=LG.cm.log[LG.cm.log.length-1];o.log=e[3].includes('forced transfer')&&e[4]===X.abbr&&e[5]===D.abbr;o.pid=pl.id;o.D=D.id;o.X=X.id;return o});
ok(t.onD&&t.offX&&t.n1[0]===t.n0[0]-1&&t.n1[1]===t.n0[1]+1,`forced transfer: off the old roster, on the new (${t.n0}→${t.n1})`);
ok(t.listD&&t.listX,'the Players list shows him under his new team only');ok(t.num,'he has a number at his new school');ok(t.log,'log: forced transfer old → new school');

/* 4. team colours in the team editor (live preview), then the real score bug of the user's game shows them */
await p.evaluate(()=>{for(let i=0;i<4&&!userGameThisWeek();i++){finishWeek(LG);LG.event=null}showHub('home')});
const c=await p.evaluate(()=>{const o={},g=userGameThisWeek(),opp=g.h===LG.user?g.a:g.h;o.opp=opp;o.home=g.h===opp;
  openCmTeam(opp);const h1=document.querySelector('#cmH-c1'),h2=document.querySelector('#cmH-c2');h1.value='#1E8A6F';h1.dispatchEvent(new Event('input'));h2.value='#F4E1A0';h2.dispatchEvent(new Event('input'));
  o.prev=getComputedStyle(document.querySelector('#cmPrev')).getPropertyValue('--h1').trim().toUpperCase();o.c0=T(opp).c1;document.querySelector('#cmSave').click();o.c1=T(opp).c1;o.c2=T(opp).c2;
  o.log=LG.cm.log.some(e=>e[2]==='t'&&/Primary colour/.test(e[3])&&e[5]==='#1E8A6F');closeModal();return o});
ok(c.prev==='#1E8A6F','team editor preview repaints with the draft colour');ok(c.c1==='#1E8A6F'&&c.c2==='#F4E1A0','colours saved on the team');ok(c.log,'log: primary colour before → after');
await p.evaluate(()=>openPregame(userGameThisWeek()));await p.waitForTimeout(200);const kb=await p.$('#kickoff');if(kb)await kb.click();
let sb=null;for(let i=0;i<80&&!sb;i++){await p.waitForTimeout(150);sb=await p.evaluate(o=>{const s=document.querySelector('#studioGo');if(s&&!document.querySelector('#studio').hidden){s.click();return null}
  if(!S.home||!S.away)return null;const el=document.querySelector(S.home.id===o?'#tmH':'#tmA');if(!el||!el.dataset.t)return null;return {c:el.style.getPropertyValue('--c').toUpperCase(),c2:el.style.getPropertyValue('--c2').toUpperCase(),ab:el.querySelector('.ab').textContent}},c.opp)}
ok(sb&&sb.c==='#1E8A6F'&&sb.c2==='#F4E1A0','score bug in the live game wears the new colours: '+JSON.stringify(sb));
await p.evaluate(()=>{document.querySelector('#quitHub').click();LG.live=null;saveNow(true);showHub('home')});

/* 5. forced results: a ranked team loses to an unranked one (sim with a winner), and a typed score; the normal week puts
   them in the books: final scores, records, conference standings, the AP poll */
const f0=await p.evaluate(()=>{const o={},w=LG.weeks[LG.week],rk=id=>{const i=LG.rank.indexOf(id);return i<0?99:i+1};
  const cand=w.games.filter(g=>g.hs==null&&g.h!==LG.user&&g.a!==LG.user&&!isFCS(T(g.h))&&!isFCS(T(g.a))).map(g=>{const [f,d]=rk(g.h)<rk(g.a)?[g.h,g.a]:[g.a,g.h];return {g,f,d,rf:rk(f),rd:rk(d)}}).filter(x=>x.rf<=10&&x.rd>25).sort((a,b)=>a.rf-b.rf);
  const x=cand[0];if(!x)return {none:true};o.f=x.f;o.d=x.d;o.rf=x.rf;o.conf=isConfGame(x.g);o.rec0=[T(x.f).rec.l,T(x.d).rec.w,T(x.f).rec.cl];
  CM_UI.v='sched';CM_UI.st=x.f;showHub('commish');document.querySelector(`[data-gw="${LG.week}"]`).click();document.querySelector(`[data-win="${x.d}"]`).click();o.pre=x.g.pre?{...x.g.pre}:null;
  o.forcedWin=!!o.pre&&(o.pre.hs>o.pre.as?x.g.h:x.g.a)===x.d;closeModal();
  const y=w.games.find(g=>g!==x.g&&g.hs==null&&g.h!==LG.user&&g.a!==LG.user&&g.h!==x.f&&g.a!==x.f&&g.h!==x.d&&g.a!==x.d);o.y=[y.h,y.a];
  CM_UI.st=y.h;showHub('commish');document.querySelector(`[data-gw="${LG.week}"]`).click();document.querySelector('#cmSA').value='27';document.querySelector('#cmSH').value='30';document.querySelector('#cmSGo').click();
  o.typed=y.pre&&y.pre.hs===30&&y.pre.as===27;const bad=document.querySelector('#cmSA');bad.value='14';document.querySelector('#cmSH').value='14';document.querySelector('#cmSGo').click();
  o.tieBlocked=!document.querySelector('#cmErr').hidden&&y.pre.hs===30;closeModal();o.logG=LG.cm.log.filter(e=>e[2]==='g'&&/result/.test(e[3])).length;return o});
if(f0.none)ok(false,'no ranked-vs-unranked game this week to force');
else{ok(f0.forcedWin,'"wins" sims a score with the chosen winner: '+JSON.stringify(f0.pre));ok(f0.typed,'typed score stored');ok(f0.tieBlocked,'a tie is rejected with a message');ok(f0.logG>=2,'log: both results');
  const f1=await p.evaluate(o=>{showHub('home');const b=document.querySelector('#simGame')||document.querySelector('#advWeek');b.click();const r={},w=LG.weeks[LG.week-1],g=w.games.find(g=>(g.h===o.f||g.a===o.f)&&(g.h===o.d||g.a===o.d)),y=w.games.find(g=>g.h===o.y[0]&&g.a===o.y[1]);
    r.final=g&&g.hs!=null&&winner(g)===o.d&&g.hs===o.pre.hs&&g.as===o.pre.as&&!g.pre;r.typed=y&&y.hs===30&&y.as===27;r.rec=[T(o.f).rec.l,T(o.d).rec.w,T(o.f).rec.cl];
    const st=o.conf?confStandings(LG,T(o.f).conf):null;r.stand=!o.conf||st.find(t=>t.id===o.f).rec.cl===o.rec0[2]+1;const i=LG.rank.indexOf(o.f);r.rf=i<0?99:i+1;return r},f0);
  ok(f1.final&&f1.typed,'after the week: the forced scores are the finals');
  ok(f1.rec[0]===f0.rec0[0]+1&&f1.rec[1]===f0.rec0[1]+1,'records: the favourite has a loss, the underdog a win');
  ok(f1.stand,'conference standings count it'+(f0.conf?'':' (non-conference game)'));
  ok(f1.rf>f0.rf,`AP poll: the favourite falls from #${f0.rf} to ${f1.rf>25?'unranked':'#'+f1.rf}`)}

/* 6. a prospect: stars and a commitment (signed) */
const rc=await p.evaluate(()=>{const o={},R=rcEnsure(LG),P=R.p.find(P=>P.m<0&&rcStars(P.c)===4),to=LG.teams.find(t=>t.id!==LG.user&&!isFCS(t)&&t.prestige<=2);o.n0=rcClass(LG,to.id).n;
  CM_UI.v='recruit';showHub('commish');openCmRecruit(P.i);document.querySelector('#cmEd [data-sg="st"] button[data-v="5"]').click();const s=document.querySelector('#cmRT');s.value=String(to.id);s.onchange();document.querySelector('#cmSave').click();
  o.stars=rcStars(P.c);o.m=P.m===to.id&&P.s===2;o.n1=rcClass(LG,to.id).n;o.log=LG.cm.log.filter(e=>e[2]==='r'&&e[3].includes(rcName(P))).map(e=>e[5]);o.i=P.i;o.to=to.id;
  rcWeek(LG,true,LG.week);o.stays=P.m===to.id&&P.s===2;return o});
ok(rc.stars===5,'prospect stars edited (4★ → 5★)');ok(rc.m&&rc.n1===rc.n0+1,'commissioner commitment: signed with the chosen school, its class count +1');
ok(rc.stays,'a recruiting week does not flip him');ok(rc.log.length===2,'log: stars and commitment ('+rc.log.join(', ')+')');

/* 7. undo: a player edit, then a schedule change (only the newest change, once) */
const u=await p.evaluate(()=>{const o={},u=T(LG.user),rb=starters(u,'RB')[0],sp0=rb.spd,n0=LG.cm.log.length;const D=cmPlayerDraft(rb);D.spd=r1(D.spd>3?D.spd-.5:D.spd+.5);o.e=cmPlayerSave(rb,u,D);o.mid=rb.spd!==sp0;
  CM_UI.v='players';showHub('commish');document.querySelector('#cmUndo').click();o.back=rb.spd===sp0&&LG.cm.log.length===n0&&LG.cm.u===null;o.dis=document.querySelector('#cmUndo').disabled;
  let wi=LG.week+1;while(wi<LG.R&&!cmGameOf(wi,LG.user))wi++;const g=cmGameOf(wi,LG.user),cur=g.h===LG.user?g.a:g.h,key=z=>z?[z.h,z.a,!!z.neutral].join():'';
  /* the new opponent plays someone else that week: the two games swap opponents (UI: the game editor's opponent select) */
  const nw=cmTeamsSorted().find(t=>t.id!==LG.user&&t.id!==cur&&!isFCS(t)&&cmGameOf(wi,t.id)&&!cmMet(LG.user,t.id)&&!cmMet(cur,(z=>z.h===t.id?z.a:z.h)(cmGameOf(wi,t.id))));
  const og=cmGameOf(wi,nw.id),d=og.h===nw.id?og.a:og.h,four=[LG.user,cur,nw.id,d],cnt=four.map(cmCount),k0=[key(g),key(og)];
  openCmGame(wi,LG.user);const sel=document.querySelector('#cmOpp');o.opt=[...sel.options].some(x=>+x.value===nw.id&&/swap/.test(x.textContent));sel.value=String(nw.id);document.querySelector('#cmOppGo').click();closeModal();
  const g2=cmGameOf(wi,LG.user),o2=cmGameOf(wi,d);o.changed=!!g2&&(g2.h===nw.id||g2.a===nw.id)&&!!o2&&(o2.h===cur||o2.a===cur);o.counts=four.map(cmCount).join()===cnt.join();
  o.swapLog=LG.cm.log.slice(-2).every(e=>e[2]==='g'&&/opponent/.test(e[3]));o.e3=cmUndo();
  o.gback=key(cmGameOf(wi,LG.user))===k0[0]&&key(cmGameOf(wi,nw.id))===k0[1]&&four.map(cmCount).join()===cnt.join();o.once=cmUndo()==='Nothing to undo';return o});
ok(!u.e&&u.mid&&u.back,'Undo restores the player edit and removes its log line');ok(u.dis,'Undo greys out after use');
ok(u.opt&&u.changed&&u.counts&&u.swapLog,'opponent change to a busy team swaps the two games; all four teams keep their game counts');
ok(!u.e3&&u.gback,'Undo restores both swapped games');ok(u.once,'only the newest change can be undone, once');

/* 8. validation */
const v=await p.evaluate(()=>{const u=T(LG.user),o={},q=starters(u,'QB')[0],D=cmPlayerDraft(q);D.first='';o.name=!!cmPlayerSave(q,u,D);const D2=cmPlayerDraft(q);D2.num=u.roster.find(x=>x!==q&&x.num>0).num;o.num=!!cmPlayerSave(q,u,D2);
  const T0=cmTeamDraft(u);T0.abbr=LG.teams.find(t=>t.id!==LG.user).abbr;o.abbr=!!cmTeamSave(u,T0);const T1=cmTeamDraft(u);T1.c1='#12345';o.col=!!cmTeamSave(u,T1);
  let wi=LG.week;while(wi<LG.R&&cmGameOf(wi,LG.user))wi++;const busy=LG.weeks[wi]&&LG.weeks[wi].games[0];o.busy=busy?!!cmGameAct('add',wi,LG.user,{o:busy.h}):true;
  const D3=cmPlayerDraft(q);D3.inj=40;o.inj=!!cmPlayerSave(q,u,D3);const D4=cmPlayerDraft(q);D4.ht=40;o.ht=!!cmPlayerSave(q,u,D4);o.n=LG.cm.log.length;return o});
ok(v.name&&v.num&&v.abbr&&v.col&&v.busy&&v.inj&&v.ht,'bad input is rejected (empty name, taken number, taken abbreviation, bad colour, busy opponent, 40 weeks out, 40-inch height) '+JSON.stringify(v));

/* 9. conference move (next season), league rules for the season sim, then the save round trip */
const cm=await p.evaluate(()=>{const o={},X=LG.teams.find(t=>!isFCS(t)&&t.id!==LG.user&&!isInd(LG,t)&&LG.confs[t.conf].name!=='SEC'),to=LG.confs.findIndex((c,i)=>c.div==='FBS'&&!c.ind&&i!==X.conf&&c.name==='SEC');
  openCmTeam(X.id);const s=document.querySelector('#cmCf');s.value=String(to>=0?to:LG.confs.findIndex((c,i)=>c.div==='FBS'&&!c.ind&&i!==X.conf));o.to=+s.value;document.querySelector('#cmCfGo').click();closeModal();
  o.X=X.id;o.from=X.conf;o.pend=LG.cm.mv[X.id]===o.to&&X.conf===o.from;CM_UI.v='league';showHub('commish');
  document.querySelector('#cmPo button[data-v="16"]').click();document.querySelector('#cmFire button').click();o.po=LG.settings.poN===16;o.nofire=LG.settings.noFire===true;
  o.log=LG.cm.log.filter(e=>e[2]==='l').length>=2&&LG.cm.log.some(e=>e[2]==='t'&&/conference/.test(e[3]));saveNow(true);return o});
ok(cm.pend,'conference move is pending (current season unchanged)');ok(cm.po&&cm.nofire&&cm.log,'league rules set from the League panel (16-team playoff, no firings) and logged');
const before=await p.evaluate(o=>({log:LG.cm.log.length,ed:JSON.stringify(LG.cm.ed),c1:T(T(LG.user).id)&&LG.teams.map(t=>t.c1).join(),pids:LG.teams.map(t=>t.roster.map(x=>x.id).join('.')).join('|'),
  qb:(q=>[q.id,q.acc,q.thr,ovr99(q),q.first,q.last,q.num].join())(starters(T(LG.user),'QB')[0]),mv:JSON.stringify(LG.cm.mv),rc:JSON.stringify(LG.recruit.p[o.i]),set:JSON.stringify([LG.settings.commish,LG.settings.poN,LG.settings.noFire]),games:JSON.stringify(LG.weeks.map(w=>w.games.map(g=>[g.h,g.a,g.hs,g.as])))}),rc);
await p.reload();await p.waitForSelector('#slotGo-1',{timeout:20000});await p.click('#slotGo-1');await p.waitForFunction(()=>LG&&!document.querySelector('#hub').hidden,null,{timeout:30000});
const after=await p.evaluate(o=>({log:LG.cm.log.length,ed:JSON.stringify(LG.cm.ed),c1:T(T(LG.user).id)&&LG.teams.map(t=>t.c1).join(),pids:LG.teams.map(t=>t.roster.map(x=>x.id).join('.')).join('|'),
  qb:(q=>[q.id,q.acc,q.thr,ovr99(q),q.first,q.last,q.num].join())(starters(T(LG.user),'QB')[0]),mv:JSON.stringify(LG.cm.mv),rc:JSON.stringify(LG.recruit.p[o.i]),set:JSON.stringify([LG.settings.commish,LG.settings.poN,LG.settings.noFire]),games:JSON.stringify(LG.weeks.map(w=>w.games.map(g=>[g.h,g.a,g.hs,g.as]))),
  tab:NAV.find(n=>n[0]==='more')[2].includes('commish')}),rc);
for(const k of ['log','ed','c1','pids','qb','mv','rc','set','games'])ok(before[k]===after[k],'save round trip keeps '+k);ok(after.tab,'reloaded: More › Commissioner is back');

/* 10. the season through the offseason: 16-team playoff, nobody fired, the move applied, a legal schedule, History flags */
const ss=await p.evaluate(async()=>{showHub('home');const o={stuck:''},s0=LG.season,modal=()=>{const m=document.querySelector('#modal');if(m&&!m.hidden){const e=document.querySelector('#evo-0');if(e)e.click();const x=document.querySelector('#evX');if(x)x.click();else closeModal();return true}return false};
  for(let n=0;n<900;n++){if(modal())continue;if(LG.season>s0&&LG.phase==='regular')break;
    if(LG.cfp&&!o.cfp)o.cfp={n:LG.cfp.n,seeds:LG.cfp.seeds.length,r1:LG.cfp.r1.length};
    if(LG.phase==='offseason'){if(LG.off&&LG.off.car&&!o.car)o.car={fired:LG.off.car.fired.length,you:!!LG.off.fired};if(LG.champ!=null&&!o.champ)o.champ=T(LG.champ).abbr;
      const st=document.querySelector('#stayPut');if(st){st.click();continue}const nx=document.querySelector('#offNext');if(!nx){o.stuck='offseason '+LG.off.stage;break}nx.click();await new Promise(r=>setTimeout(r,4));continue}
    const b=document.querySelector('#simGame')||document.querySelector('#advWeek');if(!b){o.stuck='week '+LG.week;break}b.click();await new Promise(r=>setTimeout(r,3))}
  o.season=LG.season;o.hist=(LG.history||[]).slice(-1)[0];return o});
ok(!ss.stuck&&ss.season===2027,'season simulated into 2027'+(ss.stuck?' (stuck at '+ss.stuck+')':''));
ok(ss.cfp&&ss.cfp.n===16&&ss.cfp.seeds===16&&ss.cfp.r1===8,'16-team playoff: 16 seeds, 8 first-round games '+JSON.stringify(ss.cfp));
ok(!!ss.champ,'a national champion was crowned ('+ss.champ+')');ok(ss.car&&ss.car.fired===0&&!ss.car.you,'no coach fired with firing off '+JSON.stringify(ss.car));
const sc=await p.evaluate(o=>{const L=LG,X=L.teams[o.X],R=L.R,bad=[],cnt={};
  for(let w=0;w<R;w++){const seen=new Set();for(const g of L.weeks[w].games){for(const id of [g.h,g.a]){if(seen.has(id))bad.push(`${L.teams[id].abbr} twice in ${L.weeks[w].label}`);seen.add(id);cnt[id]=(cnt[id]||0)+1}}}
  const fbs=L.teams.filter(t=>!isFCS(t)),lo=fbs.filter(t=>(cnt[t.id]||0)<11||(cnt[t.id]||0)>12).map(t=>t.abbr+':'+(cnt[t.id]||0));
  const lg=L.weeks.slice(0,R).flatMap(w=>w.games).filter(g=>(g.h===X.id||g.a===X.id)&&isConfGame(g));const mates=new Set(L.teams.filter(t=>t.conf===X.conf&&t.id!==X.id).map(t=>t.id));
  return {conf:X.conf,cg:L.confs[X.conf].cg,lg:lg.length,allMates:lg.every(g=>mates.has(g.h===X.id?g.a:g.h)),n:cnt[X.id]||0,bad:bad.slice(0,5),lo:lo.slice(0,8),byes:R-(cnt[X.id]||0),
    cf:L.cm.cf[X.id],news:L.news.some(n=>/Realignment/.test(n.t)),hist:typeof rbHistSeasons==='function'&&rbHistSeasons(L).includes('cm-flag'),ed:L.cm.ed[2026]}},cm);
ok(sc.conf===cm.to&&sc.cf===cm.to,'the conference move took effect in the new season');ok(sc.news,'realignment news item');
ok(sc.lg>=Math.max(1,(sc.cg||8)-2)&&sc.allMates,`moved team plays ${sc.lg} league games, all against its new conference`);
ok(sc.n>=11&&sc.n<=12&&sc.byes>=1,`moved team: ${sc.n} games, ${sc.byes} byes`);ok(!sc.bad.length,'nobody plays twice in a week '+sc.bad.join(', '));
ok(!sc.lo.length,'every FBS team has 11-12 games '+sc.lo.join(', '));ok(sc.hist&&sc.ed>0,'History flags the edited season');

/* 11. old saves: this save with every commissioner field stripped loads and plays; with --base, an older build's save code */
const old=await p.evaluate(()=>{const o={},L=JSON.parse(JSON.stringify(Object.assign({},LG,{live:null})));delete L.cm;for(const k of ['commish','poN','ccg','portal','noFire','injLg'])delete L.settings[k];
  for(const t of L.teams)for(const x of t.roster)delete x.pot;Saves.save(3,L);const M=Saves.load(3);o.load=!!M&&M.teams.length===LG.teams.length&&!M.cm;
  const keep=LG;try{LG=M;cmNav();showHub('home');o.home=!!document.querySelector('#hubBody').children.length;showHub('settings');o.sw=!!document.querySelector('#cmModeSw button')&&document.querySelector('#cmModeSw button').getAttribute('aria-checked')==='false';
    o.tab=!NAV.find(n=>n[0]==='more')[2].includes('commish');showHub('playoff');o.po=!!document.querySelector('#hubBody .card');showHub('history');o.noFlag=!document.querySelector('#hubBody .cm-flag');
    finishWeek(LG);o.week=LG.week===1}catch(e){o.err=e.message}finally{LG=keep;Saves.del(3);cmNav();showHub('home')}return o});
ok(old.load&&old.home&&old.sw&&old.tab&&old.po&&old.noFlag&&old.week&&!old.err,'a save without commissioner data loads, shows the hub (switch off, no flags) and sims a week '+(old.err||JSON.stringify(old)));
const kb2=await p.evaluate(()=>[Math.round((KV.get('gl3.slot'+SLOT)||'').length/1024),LG.cm.log.length,JSON.stringify(LG.cm).length]);console.log('save KB',kb2[0],'· log lines',kb2[1],'· commissioner state bytes (raw JSON)',kb2[2]);
if(BASE){const q=await Q.newPage(b,844,390,errs);await q.goto(Q.pageURL(BASE));await q.waitForTimeout(400);await Q.startDynasty(q,TEAM);
  const code=await q.evaluate(()=>{finishWeek(LG);return Saves.exportCode(LG)});await q.close();
  const bs=await p.evaluate(code=>{const o={};try{const L=Saves.importCode(code);Saves.save(4,L);const M=Saves.load(4);const keep=LG;LG=M;cmNav();showHub('home');o.home=true;
    LG.settings.commish=true;cmState().ok=1;cmNav();CM_UI.v='players';showHub('commish');const u=T(LG.user),q=starters(u,'QB')[0],D=cmPlayerDraft(q);D.spd=r1(D.spd>3?D.spd-.3:D.spd+.3);o.edit=cmPlayerSave(q,u,D)===''&&LG.cm.log.length>0;
    LG=keep;Saves.del(4);cmNav();showHub('home')}catch(e){o.err=e.message}return o},code);
  ok(bs.home&&bs.edit&&!bs.err,'a save code from the older build loads here and takes commissioner edits '+(bs.err||''))}

const E=[...errs,...fails];console.log('ERRORS',E.length?E.slice(0,20):'none');await b.close();process.exit(E.length?1:0)})().catch(e=>{console.error(e);console.log('ERRORS',[String(e&&e.message||e)]);process.exit(1)});
