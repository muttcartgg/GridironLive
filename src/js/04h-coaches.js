/* =========================================================
   04h · Coaches (step 5A): signature traits and badges, the coach skill tree, coordinator XP, hot seats,
   in-season firings and interim coaches, the coaching carousel (feed + offseason screen), job offers, staff hiring.
   Signature trait: every coach's traits[0], drawn as a badge (coachBadge) wherever a coach appears (pregame, Program,
     team pages, news, carousel). Your own signature comes from the skill-tree branch you have invested in most.
   Skill tree (PERKS): six branches of six nodes in four tiers; a node needs any one of its parents, the two tier-2
     "philosophies" of Offense and Defense exclude each other; tier t costs t skill points (one a coach level) or
     12·t coaching credits. Effects go through coachMod (04c), capped per effect (MOD_CAP), so nothing runs away.
   Coordinators earn XP (your staff: every game and season; CPU staffs: every season): every 250 XP is a level, the first
     unlocks a second trait (you choose yours from three), later ones can raise the rating; old coordinators slip.
   Hot seat (every head coach): security at the start of the season (c.sec, yours LG.coach.security), moved live by the
     pace against the AD's target, booster patience (blue bloods have less) and the trend against last season.
   In-season firings are rare (from week 6, a hot seat and a losing record): the better coordinator becomes the interim.
   After the season interims are kept or replaced, coaches are fired or retire, and open jobs are filled best-first from
     coordinators, head coaches one rung down, coaches fired elsewhere and new names. L.cfeed is the carousel feed.
   You: AD warnings as the seat heats up, firing after sustained failure, offers when you win big (up the ladder) or when
     the seat is hot (a way out, sometimes), coordinators poached for head-coaching jobs, and a hiring flow whose salaries
     count against the staff pool (anything over it comes out of the player budget).
   ========================================================= */

/* ---------- signature badges ---------- */
const TR_IC={TO:'<path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"/>',DM:'<path d="M12 3 5 6v5.5c0 4.3 3 7.6 7 9.5 4-1.9 7-5.2 7-9.5V6z"/>',PR:'<path d="M13.5 3 5 14h6.5l-1 7L19 10h-6.5z"/>',
  BLZ:'<path d="M12 3c.8 3.6 5 5 5 10a5 5 0 0 1-10 0c0-2.6 1.6-3.8 2-6 1.4 1 2 2.2 2 3.5 1-1.8 1.3-4.2 1-7.5z"/>',QBW:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  GURU:'<path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',AIR:'<path d="M3 11.5 21 3l-7.5 18-2.6-7.2zM10.9 13.8 21 3"/>',
  RUN:'<path d="M4 12h14M13.5 7l5 5-5 5M3.5 7.5h5M3.5 16.5h5"/>',TB:'<path d="M3 6.5h18v11H3zM3 12h18M8.5 6.5V12M15.5 6.5V12M12 12v5.5"/>',ST:'<path d="M6.5 3v8.5h11V3M12 11.5V21"/>',
  REC:'<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',PK:'<path d="M14 4h5v16h-5M3.5 12H14M10 8l4 4-4 4"/>',DEV:'<path d="m3.5 17 6-6 4 4 7-7M15 8h5.5v5.5"/>',
  MOT:'<path d="M3.5 10v4h3.5l7 4.5v-13L7 10zM17.5 9a4 4 0 0 1 0 6"/>',CLK:'<circle cx="12" cy="12.5" r="8"/><path d="M12 8.5v4.2l3 1.8M9.5 2.5h5"/>',DIS:'<path d="M5.5 21V3.5h11l-2.2 4.2 2.2 4.3h-11"/>',
  HLT:'<path d="M9.2 4h5.6v5.2H20v5.6h-5.2V20H9.2v-5.2H4V9.2h5.2z"/>',CEO:'<path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6M4 20h16"/>',NEW:'<path d="M8 4.5h8v3H8zM6.5 5.5H5V21h14V5.5h-1.5M8.5 12h7M8.5 16h5"/>'};
/* your signature, from the skill tree (the AI's come from its traits) */
const USER_SIG={o:'GURU',x:'DM',r:'REC',d:'DEV',g:'CLK',p:'CEO'};
const SIG_X={CEO:{n:'Program Builder',d:'Runs the program like a CEO: patient boosters, a deep staff budget',s:'a'},NEW:{n:'Rising Coach',d:'Learn skills on the Program tab to earn a signature',s:'a'}};
const trOf=k=>TRAITS[k]||SIG_X[k]||null;
const trIco=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${TR_IC[k]||TR_IC.NEW}</svg>`;
/* v: '' the signature (filled), '2' a second trait (outline), 's' small */
function coachBadge(k,v){const X=trOf(k);if(!X)return '';return `<span class="cbadge s-${X.s||'a'}${v?' v'+v:''}" title="${esc(X.d||'')}">${trIco(k)}<span>${esc(X.n)}</span></span>`}
function userSig(L){L=L||LG;const c=L&&L.coach;if(!c||!c.perks||!c.perks.length)return 'NEW';const w={};for(const id of c.perks){const p=PERK_BY[id];if(p)w[p.b]=(w[p.b]||0)+p.t}
  let best=null;for(const [b] of TREE_B)if(w[b]&&(!best||w[b]>w[best]))best=b;return best?USER_SIG[best]:'NEW'}
const sigOf=(c,L)=>{L=L||LG;if(!c)return null;if(L&&c===L.coach)return userSig(L);return (c.traits&&c.traits[0])||null};
const sigBadge=(c,v)=>{const k=sigOf(c);return k?coachBadge(k,v):''};

/* ---------- the coach skill tree ---------- */
const TREE_B=[['o','Offense'],['x','Defense'],['r','Recruiting'],['d','Development'],['g','Game day'],['p','Program']];
const BR_IC={o:'AIR',x:'DM',r:'REC',d:'DEV',g:'CLK',p:'CEO'};
const PERKS=[
  {id:'o1',b:'o',t:1,x:1,n:'Install Week',d:'A sharper game plan: +0.8 points a game and receivers a touch quicker',fx:{off:.8,sep:.01}},
  {id:'o2',b:'o',t:2,x:0,n:'Spread It Out',d:'Philosophy: more of the yards through the air, receivers open sooner',fx:{pass:.08,sep:.015},req:['o1'],ex:'o'},
  {id:'o3',b:'o',t:2,x:2,n:'Ground and Pound',d:'Philosophy: more carries, backs break more tackles',fx:{run:.1,brk:.02},req:['o1'],ex:'o'},
  {id:'o4',b:'o',t:3,x:0,n:'QB School',d:'Sharper and faster-developing quarterbacks',fx:{acc:.04,cmp:.02,qbxp:.15},req:['o2','o3']},
  {id:'o5',b:'o',t:3,x:2,n:'Red Zone Scripts',d:'Finish drives: +1 point a game',fx:{off:1},req:['o2','o3']},
  {id:'o6',b:'o',t:4,x:1,n:'Offensive Genius',d:'+1.2 points a game and receivers quicker still',fx:{off:1.2,sep:.01},req:['o4','o5']},
  {id:'x1',b:'x',t:1,x:1,n:'Gap Integrity',d:'Opponents score 0.8 fewer points a game',fx:{def:.8}},
  {id:'x2',b:'x',t:2,x:0,n:'Pressure Package',d:'Philosophy: 20% more sacks, the rush gets home faster',fx:{sack:.2,rush:.02},req:['x1'],ex:'x'},
  {id:'x3',b:'x',t:2,x:2,n:'Bend Don’t Break',d:'Philosophy: fewer drives finished, 0.6 fewer points allowed',fx:{stop:.02,def:.6},req:['x1'],ex:'x'},
  {id:'x4',b:'x',t:3,x:0,n:'Ball Hawks',d:'12% more interceptions and more takeaways',fx:{int:.12,to:.1},req:['x2','x3']},
  {id:'x5',b:'x',t:3,x:2,n:'Sure Tackling',d:'0.8 fewer points allowed and more forced fumbles',fx:{def:.8,fum:.1},req:['x2','x3']},
  {id:'x6',b:'x',t:4,x:1,n:'Defensive Genius',d:'1.2 fewer points allowed and stingier on every drive',fx:{def:1.2,stop:.015},req:['x4','x5']},
  {id:'r1',b:'r',t:1,x:1,n:'Silver Tongue',d:'+4 recruiting hours a week',fx:{hrs:4}},
  {id:'r2',b:'r',t:2,x:0,n:'Portal Closer',d:'+10 interest from transfers',fx:{portal:10},req:['r1']},
  {id:'r4',b:'r',t:2,x:2,n:'Living Room Closer',d:'More pull with every prospect',fx:{rec:.04},req:['r1']},
  {id:'r3',b:'r',t:3,x:0,n:'Booster Whisperer',d:'+10% collective money every year',fx:{nil:.1},req:['r2']},
  {id:'r5',b:'r',t:3,x:2,n:'Pipeline',d:'More pull with prospects and +3 hours a week',fx:{rec:.04,hrs:3},req:['r4']},
  {id:'r6',b:'r',t:4,x:1,n:'Recruiting Ace',d:'More pull, +6 transfer interest, +5% collective money',fx:{rec:.03,portal:6,nil:.05},req:['r3','r5']},
  {id:'d1',b:'d',t:1,x:1,n:'Film Junkie',d:'+10% XP for every player',fx:{xp:.1}},
  {id:'d2',b:'d',t:2,x:0,n:'Strength Program',d:'25% fewer injuries',fx:{inj:-.25},req:['d1']},
  {id:'d4',b:'d',t:2,x:2,n:'Position Coaches',d:'+10% quarterback XP and +5% XP for everyone',fx:{qbxp:.1,xp:.05},req:['d1']},
  {id:'d3',b:'d',t:3,x:0,n:'Player Developer',d:'More rating growth every offseason',fx:{grow:.25},req:['d2']},
  {id:'d5',b:'d',t:3,x:2,n:'Trench Lab',d:'Fewer sacks allowed and a better run game',fx:{prot:.15,run:.05},req:['d4']},
  {id:'d6',b:'d',t:4,x:1,n:'Talent Factory',d:'More offseason growth and +8% XP',fx:{grow:.1,xp:.08},req:['d3','d5']},
  {id:'g1',b:'g',t:1,x:1,n:'Fiery Speeches',d:'Losses cost less morale',fx:{mor:.3}},
  {id:'g2',b:'g',t:2,x:0,n:'Situational Master',d:'Wins more close games; fewer penalties',fx:{close:.05,pen:-.15},req:['g1']},
  {id:'g4',b:'g',t:2,x:2,n:'Special Teams Focus',d:'Surer kickers and +0.3 points a game',fx:{fg:.3,off:.3},req:['g1']},
  {id:'g3',b:'g',t:3,x:0,n:'Takeaway Culture',d:'Your defense forces more turnovers',fx:{int:.15,fum:.15,to:.15},req:['g2']},
  {id:'g5',b:'g',t:3,x:2,n:'Two-Minute Drill',d:'More close games won and +0.4 points a game',fx:{close:.03,off:.4},req:['g4']},
  {id:'g6',b:'g',t:4,x:1,n:'Big Game Coach',d:'Close games, morale, and half a point each way',fx:{close:.03,mor:.2,off:.5,def:.5},req:['g3','g5']},
  {id:'p1',b:'p',t:1,x:1,n:'Media Savvy',d:'Job security falls 15% slower after a bad year',fx:{sec:.15}},
  {id:'p2',b:'p',t:2,x:0,n:'Booster Club',d:'+6% collective money every year',fx:{nil:.06},req:['p1']},
  {id:'p3',b:'p',t:2,x:2,n:'Staff Mentor',d:'Coordinators earn 25% more XP',fx:{cxp:.25},req:['p1']},
  {id:'p4',b:'p',t:3,x:0,n:'Deep Pockets',d:'+15% staff salary pool',fx:{stf:.15},req:['p2']},
  {id:'p5',b:'p',t:3,x:2,n:'Coaching Tree',d:'Coordinators earn another 25% more XP',fx:{cxp:.25},req:['p3']},
  {id:'p6',b:'p',t:4,x:1,n:'Program CEO',d:'A patient AD, +6% collective money, +10% staff pool',fx:{sec:.15,nil:.06,stf:.1},req:['p4','p5']}];
const PERK_BY=Object.fromEntries(PERKS.map(p=>[p.id,p]));
const perkCost=p=>p.t;
function perkState(L,p){const c=L.coach,h=c.perks||[];if(h.includes(p.id))return 'has';
  if(p.ex&&PERKS.some(q=>q.ex===p.ex&&q.id!==p.id&&h.includes(q.id)))return 'ex';
  if(p.req&&!p.req.some(r=>h.includes(r)))return 'lock';return 'open'}
function buyPerk(L,id,cc){const c=L.coach,p=PERK_BY[id];if(!p||!c||!c.perks)return 'Unknown skill';const st=perkState(L,p);
  if(st==='has')return 'Already learned';if(st==='ex')return 'You chose the other philosophy';if(st==='lock')return 'Learn the one before it first';
  const n=perkCost(p);if(cc){if(L.credits<n*12)return 'Not enough coaching credits';L.credits-=n*12}else{if(c.sp<n)return 'Not enough skill points';c.sp-=n}
  c.perks.push(id);return null}
const FX_L={off:['Points a game','n'],def:['Points allowed a game','neg'],int:['Interceptions forced'],fum:['Fumbles forced'],to:['Takeaways'],sack:['Sacks'],rush:['Pass-rush speed'],
  prot:['Pass protection'],stop:['Defensive stops'],acc:['QB accuracy'],cmp:['Completion rate','pts'],sep:['Receiver separation'],pass:['Passing share'],run:['Run game'],brk:['Broken tackles'],
  fg:['Field goals'],rec:['Recruiting pull'],hrs:['Recruiting hours a week','n'],portal:['Transfer interest','n'],xp:['Player XP'],grow:['Offseason growth'],qbxp:['QB XP'],mor:['Morale after losses'],
  close:['Close-game edge'],pen:['Penalties'],inj:['Injuries'],nil:['Collective money'],sec:['Job security lost','neg%'],cxp:['Coordinator XP'],stf:['Staff salary pool']};
function fxList(fx){return Object.entries(fx||{}).map(([k,v])=>{const L=FX_L[k];if(!L)return null;const m=L[1],sg=v>=0?'+':'−',a=Math.abs(v);
  const val=m==='n'?sg+(a%1?a.toFixed(1):a):m==='neg'?(v>=0?'−':'+')+a.toFixed(1):m==='neg%'?'−'+Math.round(a*100)+'%':m==='pts'?sg+Math.round(a*100)+' pts':sg+Math.round(a*100)+'%';return [L[0],val]}).filter(Boolean)}

/* ---------- coordinators: XP, second traits, ratings ---------- */
const CXP=250;
function coordXP(L,c,x,mine){if(!c||!(x>0))return;c.xp=(c.xp||0)+Math.round(x);const lv=Math.floor(c.xp/CXP);
  while((c.lv||0)<lv){c.lv=(c.lv||0)+1;const k=c.role||'oc';
    if((c.traits||[]).length<2){if(mine){if(!c.pick){c.pick=shuffle((COACH_POOL[k]||COACH_POOL.oc).filter(t=>!c.traits.includes(t))).slice(0,3);L.news.unshift({t:`Your ${k.toUpperCase()} ${c.name} has earned a second trait: choose it on the Program tab.`,good:true,cb:sigOf(c)})}}
      else c.traits.push(pick((COACH_POOL[k]||COACH_POOL.oc).filter(t=>!c.traits.includes(t))))}
    else if(!c.pick&&c.r<5&&Math.random()<(mine?.55:.35)){c.r++;if(mine)L.news.unshift({t:`Your ${k.toUpperCase()} ${c.name} keeps growing: rating up to ${tOvr99(c.r)}.`,good:true,cb:sigOf(c)})}}}
function pickCoordTrait(L,k,tk){const c=L.staff[k];if(!c||!c.pick||!c.pick.includes(tk)||c.traits.includes(tk))return;c.traits.push(tk);delete c.pick}
/* a CPU coordinator's season: XP from the team's results, an old coach slips */
function coordSeason(L,t,x,k,d){x.role=k;coordXP(L,x,clamp(55+12*d,15,110),false);if(x.age>=63&&x.r>1&&Math.random()<.25)x.r--}

/* ---------- hot seat ---------- */
/* booster patience 0.55 (none) – 1.45 (plenty): blue bloods have the least, plus a fixed per-school lean */
function patience(t){const h=((t.id+1)*2654435761>>>0)%1000/1000;return clamp(1.3-(t.prestige-1)*.15+(h-.5)*.3,.55,1.45)}
const patLabel=p=>p<.85?'Low':p<1.15?'Medium':'High';
const hcOf=t=>{const s=staffOf(t);return s&&s.hc||null};
/* the league's shortfall against AD targets (wins per 12 games, by division): CPU expectations are centred on it, so an
   ordinary season leaves a CPU coach's security about where it was. Yours is measured against the AD's real target. */
const SF_C={};
function leagueSF(L,div){const k=L.season+'|'+L.week+'|'+L.phase+'|'+div;if(SF_C[k]!=null)return SF_C[k];let e=0,w=0,g=0;
  for(const t of L.teams){if(t.div!==div||!t.rec)continue;const n=t.rec.w+t.rec.l;e+=n*adTarget(t)/12;w+=t.rec.w;g+=n}
  if(Object.keys(SF_C).length>8)for(const x in SF_C)delete SF_C[x];return SF_C[k]=g?(e-w)/g*12:0}
const aiD=(L,t)=>{const n=t.rec.w+t.rec.l;return t.rec.w-n*(adTarget(t)-leagueSF(L,t.div))/12};
/* live job security: the season-start value moved by this season's pace against the AD target, patience and the trend */
function liveSec(L,t,c){c=c||hcOf(t);if(!c)return 50;const mine=c===L.coach,base=mine?(c.security==null?60:c.security):(c.sec==null?60:c.sec);
  if(L.phase!=='regular'||!t.rec)return base;const g=t.rec.w+t.rec.l;if(!g)return base;
  /* the pace projected over a 12-game season, trusted more as the games pile up */
  const pace=mine?t.rec.w-g*adTarget(t)/12:aiD(L,t),conf=Math.min(1,g/6),proj=pace*12/g,pat=patience(t)*(mine?1+perkFx('sec',L):1);let d=proj*conf*(mine?7:8);if(d<0)d/=pat;
  const hx=c.hx||[],last=hx.length?hx[hx.length-1]:null,tr=last==null?0:clamp((proj-last)*1.2,-6,6)*conf;
  return clamp(base+d+tr,0,100)}
const heatOf=(L,t,c)=>100-liveSec(L,t,c);
function hotMeter(s){const [l,cl]=hotSeat(s);return `<div class="hs-m"><span class="tag ${cl==='ok'?'ok':cl==='gold'?'gold':cl==='warn'?'':'hot'}">${l}</span>${meterHTML(100-s,cl==='hot'?'var(--hot)':cl==='warn'?'var(--warn)':'var(--ok)')}</div>`}

/* ---------- carousel feed ---------- */
function cfeed(L,e){const t=L.teams[e.t];if(t&&isFCS(t)&&e.t!==L.user&&e.f!==L.user)return;   /* FBS moves and anything about you */
  e.s=L.season;if(e.w==null)e.w=L.phase==='regular'?'':'Offseason';(L.cfeed||(L.cfeed=[])).unshift(e);if(L.cfeed.length>80)L.cfeed.length=80}
const CF_V={f:'fired',m:'fired midseason',i:'interim head coach',k:'keeps the job: interim tag removed',h:'hired as head coach',r:'retires',p:'leaves to be a head coach',u:''};
function cfeedRow(L,e){const t=L.teams[e.t];if(!t)return '';const from=e.f!=null&&L.teams[e.f]?L.teams[e.f]:null;
  const txt=e.k==='h'?`${esc(t.city)} hires <b>${esc(e.n)}</b>${from?` from ${esc(from.city)}${e.x?' ('+esc(e.x)+')':''}`:e.x?' ('+esc(e.x)+')':''}`
    :e.k==='m'?`${esc(t.city)} fires <b>${esc(e.n)}</b> midseason${e.x?' ('+esc(e.x)+')':''}`:e.k==='f'?`${esc(t.city)} fires <b>${esc(e.n)}</b>${e.x?' after a '+esc(e.x)+' season':''}`
    :e.k==='i'?`<b>${esc(e.n)}</b>${e.x?' ('+esc(e.x)+')':''} is the interim head coach at ${esc(t.city)}`:e.k==='k'?`${esc(t.city)} keeps interim <b>${esc(e.n)}</b> as head coach`
    :e.k==='r'?`<b>${esc(e.n)}</b> retires at ${esc(t.city)}`:e.k==='p'?`${esc(t.city)} ${esc(e.x||'coordinator')} <b>${esc(e.n)}</b> leaves for a head-coaching job`:esc(e.x||'');
  return `<div class="lrow cf-row"><span class="l">${badge(t,'sm')}<span>${txt}${e.c?' '+coachBadge(e.c,'s'):''}<br><small class="note">${e.s}${e.w?' · '+esc(e.w):''}</small></span></span></div>`}
function cfeedHTML(L,n,filter){const f=(L.cfeed||[]).filter(filter||(()=>true)).slice(0,n||12);return f.length?f.map(e=>cfeedRow(L,e)).join(''):'<p class="note">No coaching changes yet.</p>'}
function hotSeatList(L,n){const out=[];for(const t of L.teams){if(isFCS(t)||t.id===L.user)continue;const c=hcOf(t);if(!c||c.int)continue;out.push({t,c,s:liveSec(L,t,c)})}
  return out.sort((a,b)=>a.s-b.s).slice(0,n||8)}
function hotSeatCard(L){const rows=hotSeatList(L,8).map(({t,c,s})=>`<div class="lrow hs-row"><span class="l">${badge(t,'sm')}<span><b>${esc(c.name)}</b> ${sigBadge(c,'s')}<br><small class="note">${esc(t.city)} · ${recStr(t)} · year ${(c.ten||0)+1} · patience ${patLabel(patience(t))}</small></span></span>${hotMeter(s)}</div>`).join('');
  return `<div class="card"><div class="h2">Hot seat watch</div><p class="note">FBS head coaches most likely to be fired: the AD's expectations against results, booster patience and the trend.</p><div class="list">${rows}</div></div>`}
function carouselFeedCard(L){return `<div class="card"><div class="h2">Coaching carousel</div><div class="list">${cfeedHTML(L,10,e=>!L.teams[e.t]||!isFCS(L.teams[e.t])||e.t===L.user)}</div></div>`}

/* ---------- in-season: AD warnings for you, rare midseason firings for the CPU ---------- */
function coachWeek(L,wi){
  const w=L.weeks[wi];if(!w||w.kind!=='reg'||L.phase!=='regular'||L.rtg)return;
  const u=L.teams[L.user],g=u.rec.w+u.rec.l;if(!L.cw||L.cw.s!==L.season)L.cw={s:L.season,n:0};
  const s=liveSec(L,u,L.coach);
  if(g>=3&&s<30&&L.cw.n<1){L.cw.n=1;L.news.unshift({t:`AD warning: the athletic director gives ${L.coach.name} a public vote of confidence. Boosters expect ${adTarget(u)}+ wins; the seat is getting hot.`,cb:userSig(L)})}
  if(g>=5&&s<15&&L.cw.n<2){L.cw.n=2;L.news.unshift({t:`Final warning: the athletic director says the program must turn around this season. Another losing year and ${L.coach.name} will be fired.`,cb:userSig(L)});if(typeof toast==='function')try{toast('Final warning from the AD: the seat is scorching')}catch(e){}}
  if(wi<5||wi>L.R-3)return;
  for(const t of L.teams){if(t.id===L.user||!t.staff)continue;const c=t.staff.hc;if(!c||c.int||(c.ten||0)<1)continue;
    const gp=t.rec.w+t.rec.l;if(gp<5||t.rec.l<t.rec.w+3)continue;const ls=liveSec(L,t,c);if(ls>=11)continue;
    if(!(typeof cmNoFire==='function'&&cmNoFire(L))&&Math.random()<.05+(11-ls)*.008)fireMidseason(L,t,c,w.label)}
}
function fireMidseason(L,t,c,wk){const s=t.staff,k=s.oc&&s.dc?(s.oc.r>=s.dc.r?'oc':'dc'):s.oc?'oc':'dc',x=s[k],rec=`${t.rec.w}–${t.rec.l}`;
  cfeed(L,{k:'m',t:t.id,n:c.name,c:sigOf(c),x:rec,w:wk});
  if(x){s.hc=Object.assign(x,{int:1,ten:0,sec:50,yrs:1,role:k});const nx=genCoach(k,Math.max(1,staffQ(t)-1.1),{t});nx.int=1;nx.role=k;s[k]=nx}
  else s.hc=Object.assign(genCoach('hc',staffQ(t)-1,{t}),{int:1,ten:0,sec:50,yrs:1});
  cfeed(L,{k:'i',t:t.id,n:s.hc.name,c:sigOf(s.hc),x:x?k.toUpperCase():'',w:wk});
  if(c.r>=3&&c.age<64){delete c.hot;(L.cfree||(L.cfree=[])).push(c);if(L.cfree.length>12)L.cfree.shift()}
  if(!isFCS(t))L.news.unshift({t:`${t.city} fires ${c.name} midseason (${rec}). ${x?k.toUpperCase()+' ':''}${s.hc.name} is the interim head coach.`,cb:sigOf(s.hc)})}

/* ---------- end of season: your review (patience, trend, the Media Savvy perk), coordinator XP ---------- */
function coachSeasonEnd(L,s0){
  if(L.rtg||s0==null)return;const u=L.teams[L.user],o=L.off,c=L.coach;if(!o||!u)return;
  const d=u.rec.w-o.target,pat=patience(u)*(1+perkFx('sec',L)),last=(c.hx||[]).length?c.hx[c.hx.length-1]:null;
  let delta=o.delta;if(delta<0)delta=delta/pat;const tr=last==null?0:clamp((d-last)*1.5,-6,6);delta=Math.round(delta+tr);
  c.security=clamp(s0+delta,0,100);o.delta=delta;o.trend=tr;c.hx=[...(c.hx||[]),Math.round(d)].slice(-3);
  const h=L.history[L.history.length-1]||{},b=1+perkFx('cxp',L);
  for(const k of ['oc','dc']){const x=L.staff&&L.staff[k];if(!x)continue;x.role=k;coordXP(L,x,(40+(h.bowl&&h.bowl.won?20:0)+(u.cc?30:0)+(o.madePO?30:0)+(o.champ?50:0))*b,true)}
}

/* ---------- coaching carousel: reviews, firings, retirements, interims, the coaching ladder, poached coordinators ---------- */
const jobLvl=t=>(isFCS(t)?0:.3)+.14*t.prestige+.1*clamp((t.cap||40000)/100000,0,1);
const offerSal=(L,t)=>coachSalary('hc',clamp(2+Math.floor(((L.coach&&L.coach.lvl)||1)/2),2,5),t);
function runCarousel(L){
  const o=L.off;if(o.car)return o.car;ensureCareer(L);
  const u=L.teams[L.user],car={fired:[],retired:[],hired:[],poached:[],free:(L.cfree||[]).slice(),interim:[],promo:[],you:{}},open=[];L.cfree=[];
  for(const t of L.teams){if(t.id===L.user||!t.staff)continue;const s=t.staff,c=s.hc;
    const d=aiD(L,t)+(t.cc?1.5:0)+(L.champ===t.id||L.champF===t.id?3:0);
    for(const k of ['oc','dc']){const x=s[k];if(!x)continue;x.age++;x.yrs--;if(x.int&&Math.random()<.6)delete x.int;if(x.yrs<=0){x.yrs=rint(2,3);x.sal=Math.round(x.sal*1.08/10)*10}coordSeason(L,t,x,k,d)}
    if(!c){open.push(t);continue}
    c.age++;c.ten=(c.ten||0)+1;c.yrs=(c.yrs||3)-1;
    if(c.int){   /* an interim keeps the job after a good finish; otherwise the search opens */
      if(Math.random()<(d>=0?.6:d>=-2?.25:.04)){delete c.int;delete c.role;Object.assign(c,{ten:1,yrs:rint(3,5),sec:62,sal:coachSalary('hc',c.r,t)});car.promo.push({t:t.id,name:c.name,c:sigOf(c)});cfeed(L,{k:'k',t:t.id,n:c.name,c:sigOf(c)})}
      else{car.interim.push({t:t.id,name:c.name,c:sigOf(c),rec:`${t.rec.w}–${t.rec.l}`});s.hc=null;open.push(t)}
      continue}
    const pat=patience(t),last=(c.hx||[]).length?c.hx[c.hx.length-1]:null,s0=c.sec==null?60:c.sec;let adj=d*8;if(adj<0)adj/=pat;
    c.sec=clamp(s0+(60-s0)*.25+adj+(c.ten<=1?5:0)+(last==null?0:clamp((d-last)*1.5,-6,6)),0,100);   /* old seasons fade a quarter a year */c.hx=[...(c.hx||[]),Math.round(d)].slice(-3);c.hot=d>=2;
    if(d>=2&&c.r<5&&Math.random()<.35)c.r++;else if(d<=-3&&c.r>1&&Math.random()<.25)c.r--;else if(c.age>=64&&c.r>1&&Math.random()<.12)c.r--;
    if(c.yrs<=0&&c.sec>=35){c.yrs=rint(3,5);c.sal=Math.round(c.sal*1.15/10)*10}
    let why=null;if(c.age>=67&&Math.random()<.3+(c.age-67)*.12)why='retired';
    else if(!(typeof cmNoFire==='function'&&cmNoFire(L))&&c.ten>=2&&(c.sec<16||c.yrs<=0||(c.sec<30&&Math.random()<.35)))why='fired';
    if(why){const e={t:t.id,name:c.name,c:sigOf(c),rec:`${t.rec.w}–${t.rec.l}`};(why==='fired'?car.fired:car.retired).push(e);cfeed(L,{k:why==='fired'?'f':'r',t:t.id,n:c.name,c:e.c,x:e.rec});
      if(why==='fired'&&c.r>=3&&c.age<64)car.free.push(c);s.hc=null;open.push(t)}
  }
  /* you: contract, extension or dismissal, then job offers (open jobs first) */
  const lc=L.coach,ten=tenureAt(L),sec=lc.security,h=L.history[L.history.length-1]||{},Y=car.you;lc.age=(lc.age||40)+1;lc.yrs=(lc.yrs||5)-1;
  const fired=!L.rtg&&!(typeof cmNoFire==='function'&&cmNoFire(L))&&((sec<=10&&ten>=2)||(lc.yrs<=0&&sec<40));   /* 04l: commissioner rule, nobody is fired */
  if(!fired&&lc.yrs<=0){lc.yrs=3;Y.ext=`Your contract is renewed for 3 years at ${money(lc.sal)} a year.`}
  else if(!fired&&sec>=72&&lc.yrs<=2){lc.yrs+=3;lc.sal=Math.round(lc.sal*1.25/10)*10;Y.ext=`The AD rewards you with a 3-year extension and a raise to ${money(lc.sal)} a year.`}
  const ul=jobLvl(u);let pool=[],why='';
  if(L.rtg)pool=[];
  else if(fired){why='fired';const low=t=>t.id!==L.user&&jobLvl(t)<ul-.02;const op=open.filter(low);pool=op.concat(shuffle(L.teams.filter(t=>low(t)&&!op.includes(t)&&t.prestige<=Math.max(2,u.prestige-1))).slice(0,Math.max(0,3-op.length)))}
  else if(h.w>=o.target+2||o.champ||o.madePO){why='up';const up=t=>t.id!==L.user&&qOf(t)>qOf(u)+.2&&qOf(t)<qOf(u)+1.6;pool=open.filter(up);if(pool.length<2)pool=pool.concat(shuffle(L.teams.filter(t=>up(t)&&!pool.includes(t))).slice(0,2))}
  else if(sec<30&&ten>=1&&Math.random()<.75){why='out';const lat=t=>t.id!==L.user&&jobLvl(t)<=ul+.02&&jobLvl(t)>=ul-.3;pool=open.filter(lat);if(!pool.length)pool=shuffle(L.teams.filter(lat)).slice(0,1)}
  if(fired&&!pool.length)pool=shuffle(L.teams.filter(t=>t.id!==L.user&&t.prestige<=2)).slice(0,3);   /* always somewhere to land */
  const offers=shuffle(pool.slice()).sort((a,b)=>open.includes(b)-open.includes(a)).slice(0,fired?3:why==='out'?rint(1,2):rint(1,3));
  o.fired=fired;o.why=why;o.offers=offers.map(t=>t.id);o.hold=offers.filter(t=>open.includes(t)).map(t=>t.id);
  /* your coordinators: successful ones get head-coaching offers; an interim steps in until you hire */
  const good=(h.w||0)>=o.target+1||o.madePO||o.champ;
  if(L.staff)for(const k of ['oc','dc']){const x=L.staff[k];if(!x)continue;x.age++;x.yrs--;if(x.yrs<=0){x.yrs=2;x.sal=Math.round(x.sal*1.1/10)*10}
    if(L.rtg||x.int)continue;
    const job=open.filter(t=>!o.hold.includes(t.id)&&jobLvl(t)<=ul+.05&&!car.poached.some(p=>p.to===t.id)).sort((a,b)=>jobLvl(b)-jobLvl(a))[0];
    if(job&&x.r>=3&&Math.random()<(x.r-2)*.13+(good?.15:0)){const nx=genCoach(k,Math.max(1,x.r-1.5),{t:u});nx.int=1;nx.role=k;car.poached.push({role:k,name:x.name,c:sigOf(x),to:job.id,repl:nx.name});
      cfeed(L,{k:'p',t:u.id,n:x.name,c:sigOf(x),x:k.toUpperCase()});delete x.pick;delete x.role;
      hireHC(L,job,Object.assign(x,{ten:0,sec:65}),car,{role:k,from:u.id});open.splice(open.indexOf(job),1);L.staff[k]=nx}}
  fillJobs(L,open.filter(t=>!o.hold.includes(t.id)),car);
  refreshStaffPool(L);
  o.car=car;return car;
}
function hireHC(L,t,c,car,src){
  Object.assign(c,{ten:0,yrs:rint(4,6),sec:65,sal:coachSalary('hc',c.r,t)});delete c.hot;delete c.int;delete c.role;delete c.pick;t.staff.hc=c;t.newHC=L.season;
  if(Math.random()<.5)t.staff.oc=genCoach('oc',staffQ(t)-.3,{t});if(Math.random()<.5)t.staff.dc=genCoach('dc',staffQ(t)-.3,{t});
  const from=src&&src.from!=null?src.from:null,role=src?src.role:'new';car.hired.push({t:t.id,name:c.name,c:sigOf(c),from,role});
  cfeed(L,{k:'h',t:t.id,n:c.name,c:sigOf(c),f:from,x:role==='oc'||role==='dc'?role.toUpperCase():role==='hc'?'':role==='free'?'out of work':''});
}
/* open jobs, best first; a head coach who moves up opens his old job (the ladder); coordinators and fired coaches get chances too */
function fillJobs(L,list,car){
  list=list.slice();let guard=0;
  while(list.length&&guard++<300){
    list.sort((a,b)=>jobLvl(b)-jobLvl(a));const t=list.shift(),want=jobLvl(t);let best=null;
    const cand=(c,sc,from,role)=>{if(!best||sc>best.sc)best={c,sc,from,role}};
    for(const x of L.teams){if(x.id===t.id||x.id===L.user||!x.staff)continue;const s=x.staff,lx=jobLvl(x);
      if(s.hc&&s.hc.hot&&!s.hc.int&&s.hc.ten>=2&&lx<want-.1&&lx>=want-.45&&!list.includes(x))cand(s.hc,s.hc.r+.8+R(0,1.4)-(want-lx)*2,x,'hc');   /* one rung up the ladder at a time */
      for(const k of ['oc','dc'])if(s[k]&&!s[k].int&&s[k].r>=4&&lx>=want-.3&&lx>=want-.05+(s[k].r===5?-.2:0))cand(s[k],s[k].r-.5+R(0,1.4)+((s[k].traits||[]).length>1?.3:0),x,k)}
    for(const c of car.free)if(c.r>=3&&!c.taken)cand(c,c.r-1.2+R(0,1.2)-(want>.9?1:0),null,'free');
    const gen=genCoach('hc',1+want*3.6,{t});cand(gen,gen.r-.6+R(0,1.2),null,'new');
    const {c,from,role}=best;
    if(role==='hc'){from.staff.hc=null;list.push(from)}
    else if(role==='oc'||role==='dc'){from.staff[role]=genCoach(role,staffQ(from)-.3,{t:from});cfeed(L,{k:'p',t:from.id,n:c.name,c:sigOf(c),x:role.toUpperCase()})}
    else if(role==='free')c.taken=true;
    hireHC(L,t,c,car,{role,from:from?from.id:null});
  }
}
/* after you take a job or stay put: the open jobs held for you get filled, your old job too */
function finishCarousel(L,take){
  const o=L.off,car=o.car||{fired:[],retired:[],hired:[],poached:[],free:[],interim:[],promo:[],you:{}};o.car=car;const old=L.user,rest=[];
  if(take!=null){const nt=L.teams[take],dis=nt&&nt.staff&&nt.staff.hc;
    if(dis&&!(o.hold||[]).includes(take)){car.fired.push({t:take,name:dis.name,c:sigOf(dis),rec:`${nt.rec.w}–${nt.rec.l}`,you:1});cfeed(L,{k:'f',t:take,n:dis.name,c:sigOf(dis),x:`${nt.rec.w}–${nt.rec.l}`});if(dis.r>=3)car.free.push(dis)}
    takeJob(L,take);rest.push(L.teams[old]);car.you.moved=take;if(nt.staff)nt.staff.hc=null;
    const ot=L.teams[old];if(ot.staff){ot.staff.oc=genCoach('oc',staffQ(ot)-.3,{t:ot});ot.staff.dc=genCoach('dc',staffQ(ot)-.3,{t:ot})}   /* your coordinators came with you */
    cfeed(L,{k:'h',t:take,n:L.coach.name,c:userSig(L),f:old,x:o.fired?'after being fired':''});refreshStaffPool(L)}
  for(const id of (o.hold||[]))if(id!==L.user)rest.push(L.teams[id]);
  for(const t of rest)if(t.staff)t.staff.hc=null;
  fillJobs(L,rest.filter(t=>t.staff),car);o.hold=[];
  for(const t of L.teams)if(t.staff&&t.staff.hc){delete t.staff.hc.hot;delete t.staff.hc.taken}
  car.free=[];car.n=carCount(L,car);
  const big=[...car.fired.map(x=>({...x,k:'f'})),...car.hired.map(x=>({...x,k:'h'}))].filter(x=>L.teams[x.t]&&!isFCS(L.teams[x.t])&&x.t!==L.user).sort((a,b)=>L.teams[b.t].prestige-L.teams[a.t].prestige).slice(0,4);
  for(const x of big.reverse())L.news.unshift({cb:x.c,t:x.k==='f'?`${L.teams[x.t].city} fires ${x.name} after a ${x.rec} season.`:`${L.teams[x.t].city} hires ${x.name}${x.from!=null&&L.teams[x.from]?` from ${L.teams[x.from].city}${x.role==='oc'||x.role==='dc'?' ('+x.role.toUpperCase()+')':''}`:''} as head coach.`});
  for(const p of car.poached)L.news.unshift({cb:p.c,t:`Your ${p.role.toUpperCase()} ${p.name} leaves to become head coach at ${L.teams[p.to].city}. ${p.repl} is the interim; hire a replacement on the Program tab.`});
  if(car.n)L.news.unshift({t:`The coaching carousel: ${car.n} FBS programs have new head coaches.`});
  portalStart(L);o.stage='portal';
}
/* distinct FBS programs with a new head coach this cycle (midseason interims included) */
function carCount(L,car){const ids=new Set();for(const x of [...car.hired,...car.promo,...car.interim])ids.add(x.t);if(car.you&&car.you.moved!=null)ids.add(car.you.moved);
  return [...ids].filter(id=>L.teams[id]&&!isFCS(L.teams[id])).length}

/* ---------- your staff: the salary pool, candidates, hiring ---------- */
const staffPool=L=>{const u=L.teams[L.user];return Math.round(2.2*coachSalary('oc',clamp(Math.round(staffQ(u)),1,5),u)*(1+perkFx('stf',L))/10)*10};
const staffSpend=L=>((L.staff.oc&&L.staff.oc.sal)||0)+((L.staff.dc&&L.staff.dc.sal)||0);
const hireOver=(L,k,c)=>{const s=staffSpend(L);return Math.max(0,s-((L.staff[k]&&L.staff[k].sal)||0)+c.sal-Math.max(staffPool(L),s))};   /* only new money over the pool costs budget */
/* five candidates per side around the program's level (02 refreshStaffPool made two) */
refreshStaffPool=function(L){const u=L.user!=null&&L.teams[L.user],q=u?staffQ(u)-.3:2.5;const mk=k=>[-1.4,-.8,-.2,.4,1].map(d=>{const c=genCoach(k,q+d+R(-.2,.2),u?{t:u}:null);c.role=k;return c}).sort((a,b)=>b.r-a.r);L.pool={oc:mk('oc'),dc:mk('dc')}};
function hireCoord(L,k,i){const c=L.pool[k]&&L.pool[k][i];if(!c)return 'Candidate gone';const over=hireOver(L,k,c);if(over>Math.max(0,L.nil||0))return 'Not enough left in the player budget';
  const old=L.staff[k];if(over)spendNIL(L,'staff',over);Object.assign(c,{yrs:rint(2,4),role:k});delete c.int;L.staff[k]=c;L.pool[k].splice(i,1);
  if(old&&!old.int&&old.r>=2){delete old.pick;old.role=k;L.pool[k].push(old)}
  L.news.unshift({t:`${c.name} is your new ${k==='oc'?'offensive':'defensive'} coordinator: ${money(c.sal)} a year${over?`, ${money(over)} of it over the staff pool from the player budget`:''}.`,good:true,cb:sigOf(c)});return null}
function openStaffHire(k){
  const L=LG,cur=L.staff[k],pool=staffPool(L),spend=staffSpend(L);
  const rows=L.pool[k].map((c,i)=>{const over=hireOver(L,k,c),can=over<=Math.max(0,L.nil||0);
    return coachRow(k,c,`<span class="sh-c"><small class="note">${over?`${money(over)} over the pool`:'Fits the pool'}</small><button class="btn sm" id="sh-${k}-${i}" ${can?'':'disabled'}>Hire</button></span>`)}).join('');
  openModal(`<div class="eyebrow">Hire a${k==='oc'?'n offensive':' defensive'} coordinator</div><div class="h2">${cur&&cur.int?'Replace the interim '+esc(cur.name):'Candidates'}</div>
    <p class="note">Staff salary pool ${money(pool)} a year, ${money(spend)} committed. Anything over the pool comes out of your player budget (${money(L.nil)} left). Signature traits work in played and simulated games.</p>
    <div class="list">${rows||'<p class="note">No candidates right now.</p>'}</div><div class="btns"><button class="btn ghost" id="shX">Close</button></div>`);
  on('shX',()=>{closeModal();rerender()});
  L.pool[k].forEach((c,i)=>on(`sh-${k}-${i}`,()=>{const e=hireCoord(L,k,i);if(e){toast(e);return}saveNow();closeModal();rerender();toast(`${c.name} hired`)}));
}

/* ---------- save migration (04c ensureCareer, car 2): interim flags instead of name tags, renamed and unknown traits ---------- */
function coachMigrate(L){
  const fix=(c,k)=>{if(!c)return;if(/ \(interim\)$/.test(c.name||'')){c.name=c.name.replace(/ \(interim\)$/,'');c.int=1}
    c.traits=(c.traits||[]).map(x=>TRAITS[x]?x:OLD_TRAIT[x]||null).filter(Boolean);if(!c.traits.length)c.traits=[pick(COACH_POOL[k]||COACH_POOL.hc)]};
  for(const t of L.teams)if(t.staff){fix(t.staff.hc,'hc');fix(t.staff.oc,'oc');fix(t.staff.dc,'dc')}
  if(L.staff){for(const k of ['oc','dc']){if(!L.staff[k])L.staff[k]=genCoach(k,2);fix(L.staff[k],k)}}
  if(L.pool)for(const k of ['oc','dc'])(L.pool[k]||[]).forEach(c=>fix(c,k));
  const c=L.coach;if(c&&c.perks)c.perks=c.perks.filter(id=>PERK_BY[id]);
}

/* ---------- hooks into the season (03): weekly warnings and firings, your season review, coordinator game XP ---------- */
if(typeof finishWeek==='function'){const _fw=finishWeek;finishWeek=function(L){const wi=L.week,ph=L.phase;const r=_fw.apply(this,arguments);if(ph==='regular')try{coachWeek(L,wi)}catch(e){console.error(e)}return r}}
if(typeof startOffseason==='function'){const _so=startOffseason;startOffseason=function(L){const s0=L.coach?L.coach.security:null;const r=_so.apply(this,arguments);try{coachSeasonEnd(L,s0)}catch(e){console.error(e)}return r}}
if(typeof processUserGame==='function'){const _pu=processUserGame;processUserGame=function(L,g,info){const r=_pu.apply(this,arguments);
  try{if(!L.rtg&&L.staff)for(const k of ['oc','dc']){const x=L.staff[k];if(x){x.role=k;coordXP(L,x,(info.won?10:4)*(1+perkFx('cxp',L)),true)}}}catch(e){console.error(e)}return r}}
if(typeof startNewSeason==='function'){const _ns=startNewSeason;startNewSeason=function(L){const r=_ns.apply(this,arguments);
  try{const c=L.coach,u=L.teams[L.user];if(!L.rtg&&c&&u&&c.security<30)L.news.unshift({t:`${c.name} enters ${L.season} on the hot seat: the AD wants ${adTarget(u)}+ wins.`,cb:userSig(L)})}catch(e){console.error(e)}return r}}

/* ---------- UI: Program tab ---------- */
function careerCoachHTML(){
  const L=LG,c=L.coach,u=T(L.user),tgt=adTarget(u),g=u.rec.w+u.rec.l,s=liveSec(L,u,c),[hs,hc]=hotSeat(s),pat=patience(u);
  const pace=L.phase==='regular'&&g?Math.round(u.rec.w/g*12):null,warn=L.cw&&L.cw.s===L.season?L.cw.n:0,last=(c.hx||[]).slice(-1)[0];
  return `<div class="card"><div class="eyebrow">Head coach · level ${c.lvl}</div><div class="h2">${esc(c.name)}</div><div class="cb-row">${coachBadge(userSig(L))}</div>
    <div class="kv"><span>Career record</span><b>${c.w}–${c.l}</b></div><div class="kv"><span>Seasons · here</span><b>${c.seasons} · ${tenureAt(L)}</b></div>
    <div class="kv"><span>Titles · conf · bowls</span><b>${c.natties} · ${c.confs} · ${c.bowls}</b></div><div class="kv"><span>Playoff trips · COY</span><b>${c.playoffs} · ${c.coy}</b></div>
    <div class="kv"><span>Contract</span><b>${c.yrs} yr${c.yrs===1?'':'s'} left · ${money(c.sal)}/yr</b></div>
    <div class="kv"><span>AD expectation</span><b>${tgt}+ wins${pace!=null?` · on pace for ${pace}`:''}</b></div>
    <div class="kv"><span>Booster patience</span><b>${patLabel(pat)}</b></div>
    <div class="kv"><span>Hot seat</span><b class="${hc==='hot'?'res-l':''}">${hs} · ${Math.round(100-s)}°</b></div>${meterHTML(100-s,hc==='hot'?'var(--hot)':hc==='warn'?'var(--warn)':'var(--ok)')}
    <p class="note">Job security ${Math.round(s)}%${L.phase==='regular'&&g?` (started the season at ${Math.round(c.security)}%)`:''}. Each win above or below the target moves it about 7 points; impatient boosters make losses count more${last!=null?`; last season you finished ${last>=0?'+':''}${last} against the target`:''}.</p>
    ${warn?`<p class="note res-l">${warn>1?'Final warning: another losing season and you will be fired.':'The AD has issued a vote of confidence. Win now.'}</p>`:''}
    <div class="kv"><span>Coach XP</span><b>${c.xp}/${lvlNeed(c.lvl)}</b></div>${meterHTML(c.xp/lvlNeed(c.lvl)*100,'var(--los)')}</div>`;
}
let TREE_BR='o',TREE_SEL=null;
function careerTreeHTML(){
  const L=LG,c=L.coach,B=TREE_BR,nodes=PERKS.filter(p=>p.b===B),st=p=>perkState(L,p);
  let sel=PERK_BY[TREE_SEL];if(!sel||sel.b!==B)sel=nodes.find(p=>st(p)==='open')||nodes.find(p=>st(p)!=='has')||nodes[0];
  const chips=TREE_B.map(([k,n])=>{const all=PERKS.filter(p=>p.b===k),have=all.filter(p=>c.perks.includes(p.id)).length,can=all.some(p=>st(p)==='open'&&c.sp>=perkCost(p));
    return `<button class="chipbtn tr-chip" data-b="${k}" aria-pressed="${k===B}">${trIco(BR_IC[k])}<span>${n}</span><small>${have}/${all.length}</small>${can?'<i class="tr-dot"></i>':''}</button>`}).join('');
  const X=[20,50,80],RH=100,NH=78,H=RH*3+NH+4,y=t=>(t-1)*RH+2;
  const lines=nodes.flatMap(p=>(p.req||[]).map(r=>{const q=PERK_BY[r];if(!q||q.b!==B)return '';const a=c.perks.includes(r),b=c.perks.includes(p.id);
    return `<line x1="${X[q.x]}" y1="${y(q.t)+NH}" x2="${X[p.x]}" y2="${y(p.t)}" class="${a&&b?'on':a&&st(p)==='open'?'av':st(p)==='ex'?'ex':''}" vector-effect="non-scaling-stroke"/>`})).join('');
  const node=p=>{const s=st(p),n=perkCost(p);return `<button class="tn c${p.x} st-${s}${p===sel?' sel':''}" id="tn-${p.id}" style="left:${X[p.x]}%;top:${y(p.t)}px;height:${NH}px"><i>Tier ${p.t}</i><b>${esc(p.n)}</b><small>${s==='has'?'Learned':s==='ex'?'Other path':s==='lock'?'Locked · '+n+' pt':n+' pt · '+n*12+' CC'}</small></button>`};
  const s=st(sel),n=perkCost(sel),req=(sel.req||[]).map(r=>PERK_BY[r]&&PERK_BY[r].n).filter(Boolean),rival=sel.ex?PERKS.find(q=>q.ex===sel.ex&&q.id!==sel.id):null;
  const fx=fxList(sel.fx).map(([l,v])=>`<span class="tfx"><em>${esc(l)}</em><b>${esc(v)}</b></span>`).join('');
  const detail=`<div class="tr-detail"><div class="setrow"><div style="min-width:0"><div class="eyebrow">${esc(TREE_B.find(b=>b[0]===B)[1])} · tier ${sel.t}${sel.ex?' · philosophy':''}</div><div class="h2">${esc(sel.n)}</div></div>
      ${s==='has'?'<span class="tag gold">Learned</span>':`<span class="tr-buy"><button class="btn sm" id="perkBuy" ${s!=='open'||c.sp<n?'disabled':''}>${n} skill pt${n>1?'s':''}</button><button class="btn sm ghost" id="perkBuyCC" ${s!=='open'||L.credits<n*12?'disabled':''}>${n*12} CC</button></span>`}</div>
    <p class="note">${esc(sel.d)}.${req.length?` Needs ${req.length>1?'either ':''}${req.map(esc).join(' or ')}.`:''}${rival?` Pick one: ${esc(sel.n)} or ${esc(rival.n)}.`:''}${s==='ex'?' You chose the other path.':''}</p><div class="tfxs">${fx}</div></div>`;
  return `<div class="card tr-card"><div class="setrow"><div class="h2">Coaching skill tree</div><span class="pill">${c.sp} skill point${c.sp===1?'':'s'} · ${L.credits} CC</span></div>
    <p class="note">Wins, bowls and titles earn XP; every level is a skill point. Tier 1–4 skills cost 1–4 points (or 12 coaching credits a point). Your signature: ${coachBadge(userSig(L),'s')}</p>
    <div class="chips scrollx tr-chips">${chips}</div>
    <div class="tr-tree" style="height:${H}px"><svg class="tr-lines" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes.map(node).join('')}</div>${detail}</div>`;
}
function careerStaffHTML(){
  const L=LG,pool=staffPool(L),spend=staffSpend(L);
  const row=k=>{const c=L.staff[k],nx=((c.lv||0)+1)*CXP,xp=c.xp||0;
    const prog=c.pick?`<div class="st-pick"><span class="note">Choose a second trait:</span>${c.pick.map((tk,i)=>`<button class="btn sm ghost" id="stPick-${k}-${i}">${coachBadge(tk,'s')}</button>`).join('')}</div>`
      :`<div class="kv"><span>${(c.traits||[]).length<2?'XP to a second trait':'XP to the next level'}</span><b>${xp}/${nx}</b></div>${meterHTML((xp-(c.lv||0)*CXP)/CXP*100,'var(--los)')}`;
    return coachRow(k,c,'')+prog+`<div class="st-act"><button class="btn sm ${c.int?'':'ghost'}" id="stHire-${k}">${c.int?'Hire a replacement':'Replace'}</button>${c.int?'<span class="tag hot">Vacancy · interim</span>':''}</div>`};
  return `<div class="card"><div class="setrow"><div class="h2">Coordinators</div><span class="pill">${money(spend)} of ${money(pool)} staff pool</span></div>
    <div class="list">${row('oc')}${row('dc')}</div>
    <p class="note">Signature traits work in played and simulated games. Coordinators earn XP every game: the first ${CXP} unlocks a second trait. Winning coordinators get head-coaching offers.</p></div>`;
}
function bindCareer(){
  document.querySelectorAll('.tr-chip').forEach(b=>b.onclick=()=>{TREE_BR=b.dataset.b;TREE_SEL=null;rerender()});
  PERKS.forEach(p=>on('tn-'+p.id,()=>{TREE_SEL=p.id;TREE_BR=p.b;rerender()}));
  const sel=()=>{const n=PERKS.filter(p=>p.b===TREE_BR),s=PERK_BY[TREE_SEL];return s&&s.b===TREE_BR?s:n.find(p=>perkState(LG,p)==='open')||n.find(p=>perkState(LG,p)!=='has')||n[0]};
  const go=cc=>{const p=sel(),e=buyPerk(LG,p.id,cc);if(e){toast(e);return}TREE_SEL=p.id;saveNow();rerender();toast(p.n+' learned')};
  on('perkBuy',()=>go(false));on('perkBuyCC',()=>go(true));
  for(const k of ['oc','dc']){on('stHire-'+k,()=>openStaffHire(k));const c=LG.staff[k];(c&&c.pick||[]).forEach((tk,i)=>on(`stPick-${k}-${i}`,()=>{pickCoordTrait(LG,k,tk);saveNow();rerender();toast(`${c.name} adds ${TRAITS[tk].n}`)}))}
}

/* ---------- UI: staff on team pages, the pregame (sheet and studio), news ---------- */
function teamStaffHTML(t){const L=LG,s=staffOf(t);if(!s)return '';const c=s.hc,mine=t.id===L.user;
  const hc=c?`<div class="lrow ts-hc"><span class="l"><span class="tag">HC</span><span><b>${esc(c.name)}</b>${c.int?' <small class="note">(interim)</small>':''}${mine?'':` <span class="ovr">${tOvr99(c.r)}</span>`}<br><span class="cb-row">${mine?coachBadge(userSig(L)):traitTags(c)}</span><br><small class="note">Year ${mine?tenureAt(L)+1:(c.ten||0)+1} · booster patience ${patLabel(patience(t))}${c.hx&&c.hx.length?' · last year '+(c.hx[c.hx.length-1]>=0?'+':'')+c.hx[c.hx.length-1]+' vs target':''}</small></span></span>${hotMeter(liveSec(L,t,c))}</div>`:`<p class="note">Head coach: search under way.</p>`;
  const co=k=>{const x=s[k];return x?`<div class="lrow"><span class="l"><span class="tag">${k.toUpperCase()}</span><span>${esc(x.name)}${x.int?' <small class="note">(interim)</small>':''} <span class="ovr">${tOvr99(x.r)}</span><br><span class="cb-row">${traitTags(x)}</span></span></span></div>`:''};
  return `<div class="eyebrow">Coaching staff</div><div class="list ts-list">${hc}${co('oc')}${co('dc')}</div>`}
const TRAIT_PG={TO:'his defense forces about 30% more turnovers, so protect the ball',DM:'his defense gives up about two fewer points a game',PR:'expect about 40% more sacks; get the ball out quickly',
  BLZ:'he blitzes on every down, so expect more sacks and picks, but the big play is there behind it',QBW:'his quarterback completes about four points more of his passes',GURU:'his offense scores more and his receivers get open sooner',
  AIR:'a pass-first attack, with more of the yards through the air',RUN:'his backs break more tackles behind a heavy run game',TB:'his lines win up front, with fewer sacks allowed and more for his rush',ST:'his kickers are surer from distance',
  REC:'his roster is stocked with blue-chip recruits',PK:'he reloads from the transfer portal every winter',DEV:'his players grow faster than most',MOT:'his team bounces back from bad moments',
  CLK:'his teams win more of the close ones, so don’t let it come down to the last possession',DIS:'his team rarely beats itself with penalties',HLT:'his team stays healthy deep into the season'};
function coachLines(u,o,n){const L=LG,out=[],add=(t,role,c,p)=>{if(!c||c===L.coach)return;const k=sigOf(c);if(k&&TRAIT_PG[k])out.push({p,t:`${t.abbr} ${role} ${c.name} (${TRAITS[k].n}): ${TRAIT_PG[k]}.`})};
  const so=staffOf(o),su=staffOf(u);if(so){add(o,'DC',so.dc,4);add(o,'head coach',so.hc,3);add(o,'OC',so.oc,2)}if(su){add(u,'OC',su.oc,1);add(u,'DC',su.dc,1)}
  return out.sort((a,b)=>b.p-a.p).slice(0,n||3).map(x=>x.t)}
function pgCoachCard(u,o,tv){const L=LG,one=t=>{const s=staffOf(t);if(!s||!s.hc)return '';const c=s.hc,mine=c===L.coach;
    return `<div class="pc-side" style="--c:${t.c1}">${badge(t,'sm')}<div class="pc-tx"><b>${esc(c.name)}</b><small>${esc(t.abbr)} head coach · ${hotSeat(liveSec(L,t,c))[0]} seat${c.int?' · interim':''}</small><span class="cb-row">${mine?coachBadge(userSig(L)):sigBadge(c)}</span><small>OC ${esc(s.oc?s.oc.name:'—')} · DC ${esc(s.dc?s.dc.name:'—')}</small><span class="cb-row">${s.oc?sigBadge(s.oc,'s'):''}${s.dc?sigBadge(s.dc,'s'):''}</span></div></div>`};
  const lines=coachLines(u,o,3);
  return `<div class="card ${tv?'stv-card ':''}pg-coach"><div class="eyebrow">Coaching matchup</div><div class="pc-grid">${one(u)}${one(o)}</div>${lines.length?`<ul class="pc-notes">${lines.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>`:''}</div>`}
function pgCoachKey(u,o){const l=coachLines(u,o,1)[0];return l||null}
/* the studio pregame (08b BC.pregame, wrapped after the whole script has run so 08y's extras come first) */
function pgCoachInject(){const body=$('#studioBody');if(!body||!S.home||!S.away||body.querySelector('.pg-coach'))return;const go=body.querySelector('#studioGo');if(!go)return;
  const u=S.home.id===LG.user?S.home:S.away.id===LG.user?S.away:S.home,o=u===S.home?S.away:S.home,html=pgCoachCard(u,o,true),grid=body.querySelector('.stv-grid');
  if(grid)grid.insertAdjacentHTML('afterend',html);else go.insertAdjacentHTML('beforebegin',html)}
queueMicrotask(()=>{if(typeof BC!=='undefined'&&BC.pregame){const _p=BC.pregame;BC.pregame=function(){const r=_p.apply(this,arguments);try{pgCoachInject()}catch(e){console.warn('coach pregame',e)}return r}}});
/* News tab: the carousel feed and the hot seat watch go above the fan feed */
if(typeof hubFeed==='function'){const _hf=hubFeed;hubFeed=function(){const h=_hf();let add='';try{add=`<div class="grid2">${carouselFeedCard(LG)}${hotSeatCard(LG)}</div>`}catch(e){console.error(e)}
  const i=h.indexOf('<div class="card"><div class="h2">The feed');return i>=0?h.slice(0,i)+add+h.slice(i):h+add}}
const newsBadge=n=>n&&n.cb?' '+coachBadge(n.cb,'s'):'';

/* ---------- UI: the offseason carousel screen ---------- */
function carouselHTML(prog){
  const L=LG,o=L.off,car=o.car,u=T(L.user),c=L.coach,nm=id=>esc(T(id).city),s=c.security,[hs,hc]=hotSeat(s);
  const offer=id=>{const t=T(id),held=(o.hold||[]).includes(id);return `<div class="offer" style="--c:${t.c1}">${badge(t,'lg')}<div class="of-tx"><b>${esc(teamName(t))}</b><small>${esc(confName(t.conf))} · prestige ${t.prestige}/5 · OVR ${tOvr99(teamOvr(t))}</small>
    <small>AD expects ${adTarget(t)}+ wins · ${patLabel(patience(t)).toLowerCase()} booster patience · ${money(offerSal(L,t))}/yr · ${held?'open job':'wants you'}</small></div><button class="btn sm" id="offer-${id}">Accept</button></div>`};
  const head=o.fired?'You have been fired.':o.offers.length?(o.why==='out'?'A way out: another program calls.':'Other programs want to hire you.'):'You are staying put.';
  const sub=o.fired?`Security ${Math.round(s)}% after ${tenureAt(L)} season${tenureAt(L)===1?'':'s'}. Your record and staff come with you to a new job; pick one.`:o.why==='out'?'Your seat is hot. You can take the job, or stay and try to save this one.':o.offers.length?'Take a bigger job, or stay and build here.':'';
  const you=`<div class="card hero car-you"><div class="eyebrow">Coaching carousel · your review</div><div class="h2">${head}</div><div class="cb-row">${coachBadge(userSig(L))}</div>
    <p class="note">${car&&car.you.ext?esc(car.you.ext)+' ':''}${sub} Contract: ${c.yrs} year${c.yrs===1?'':'s'} left at ${money(c.sal)}.</p>
    <div class="kv"><span>Hot seat</span><b class="${hc==='hot'?'res-l':''}">${hs} · security ${Math.round(s)}%</b></div>${meterHTML(100-s,hc==='hot'?'var(--hot)':hc==='warn'?'var(--warn)':'var(--ok)')}
    ${o.offers.length?`<div class="offers">${o.offers.map(offer).join('')}</div>`:''}
    <div class="btns">${o.fired?(o.offers.length?`<button class="btn wide" id="offNext">Accept the ${nm(o.offers[0])} job</button>`:''):o.offers.length?`<button class="btn ghost" id="stayPut">Decline and stay at ${esc(u.city)}</button>`:`<button class="btn wide" id="offNext">Continue to the transfer portal</button>`}</div></div>`;
  if(!car)return prog+you;
  const li=(a,f,n)=>a.length?a.slice(0,n||12).map(f).join('')+(a.length>(n||12)?`<p class="note">…and ${a.length-(n||12)} more.</p>`:''):'<p class="note">None.</p>';
  const pr=(a,b)=>T(b.t).prestige-T(a.t).prestige;
  const poach=car.poached.length?`<div class="card"><div class="h2">Your staff</div><div class="list">${car.poached.map(p=>`<div class="lrow"><span><b>${esc(p.name)}</b> ${p.c?coachBadge(p.c,'s'):''} (${p.role.toUpperCase()}) is the new head coach at ${nm(p.to)}.<br><small class="note">${esc(p.repl)} is the interim.</small></span><button class="btn sm" id="stHire-${p.role}">Hire a replacement</button></div>`).join('')}</div></div>`:'';
  const gone=[...car.fired.map(x=>({...x,w:x.you?'replaced by you':x.rec})),...car.retired.map(x=>({...x,w:'retired'})),...car.interim.map(x=>({...x,w:'interim, not kept'}))].sort(pr);
  const n=car.n!=null?car.n:carCount(L,car),mid=[...car.interim,...car.promo].filter(x=>T(x.t)&&!isFCS(T(x.t))).length;
  return prog+you+poach+`<div class="card car-sum"><div class="kpis"><div><em>FBS changes</em><b>${n}</b></div><div><em>Fired</em><b>${car.fired.length}</b></div><div><em>Midseason</em><b>${mid}</b></div><div><em>Retired</em><b>${car.retired.length}</b></div><div><em>Coordinators promoted</em><b>${car.hired.filter(x=>x.role==='oc'||x.role==='dc').length}</b></div></div></div>
    <div class="grid2"><div class="card"><div class="h2">Out · ${gone.length}</div><div class="list">${li(gone,x=>`<div class="lrow car-row"><span class="l">${badge(T(x.t),'sm')}<span>${esc(x.name)} ${x.c?coachBadge(x.c,'s'):''}<br><small class="note">${nm(x.t)} · ${esc(x.w)}</small></span></span></div>`)}</div></div>
    <div class="card"><div class="h2">New head coaches · ${car.hired.length+car.promo.length}</div><div class="list">${li([...car.hired,...car.promo.map(x=>({...x,role:'int'}))].sort(pr),x=>`<div class="lrow car-row"><span class="l">${badge(T(x.t),'sm')}<span>${esc(x.name)} ${x.c?coachBadge(x.c,'s'):''}<br><small class="note">${nm(x.t)}${x.role==='int'?' · interim kept':x.from!=null&&T(x.from)?' · from '+nm(x.from)+(x.role==='hc'?'':' '+String(x.role).toUpperCase()):x.role==='free'?' · back in the game':''}</small></span></span></div>`)}</div>${(o.hold||[]).length?'<p class="note">Jobs that want you wait for your decision.</p>':''}</div></div>
    <div class="grid2">${hotSeatCard(L)}<div class="card"><div class="h2">Carousel feed</div><div class="list">${cfeedHTML(L,10)}</div></div></div>`;
}
function bindCarousel(){
  const o=LG.off,go=id=>{finishCarousel(LG,id);saveNow();showHub('home');$('#hubScroll').scrollTop=0;if(id!=null)toast(`Welcome to ${T(LG.user).city}`)};
  o.offers.forEach(id=>on('offer-'+id,()=>go(id)));on('stayPut',()=>go(null));
  on('offNext',()=>go(o.fired&&o.offers.length?o.offers[0]:null));
  for(const k of ['oc','dc'])on('stHire-'+k,()=>openStaffHire(k));
}
