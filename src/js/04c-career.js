/* =========================================================
   04c · Coaching staffs and careers, signature traits, NIL / revenue-sharing budget, transfer portal
   Every team has a head coach, OC and DC: {name, age, r (rating 1–5), traits[1–2], yrs (contract years left), sal ($K a year)}.
   Your team: LG.coach is you (skill-tree perks), LG.staff.oc/dc are your coordinators. The game only makes up names;
   real coaches come from an imported pack (teams[].coaches, docs/PACKS.md).
   coachMod(team,key) = 1 + the team staff's summed trait effects for key (head coach traits count 70%, scaled by rating),
   capped per effect (MOD_CAP). traits[0] is the coach's signature trait (the badge). The skill tree, coordinator XP,
   hot seats, interim coaches, the carousel and job offers live in 04h-coaches.js.
   Portal (NCAA rules from 2026): one window, Jan 2–16; after a head-coaching change players get their own 15-day
   window five days after the hire; the two title-game teams get Jan 20–24.
   ========================================================= */
const TRAITS={
  TO:{n:'Turnover Specialist',d:'His defense picks off more passes and forces more fumbles',s:'d',fx:{int:.3,fum:.4,to:.3}},
  DM:{n:'Defensive Mastermind',d:'Opponents score less often',s:'d',fx:{def:1.8,stop:.035}},
  PR:{n:'Pass Rush Guru',d:'More sacks and more pressure',s:'d',fx:{sack:.4,rush:.05,def:.5}},
  BLZ:{n:'Blitz Happy',d:'Sends pressure every down: more sacks and picks, but big plays get behind the blitz',s:'d',fx:{sack:.5,int:.12,rush:.06,def:-.7}},
  QBW:{n:'QB Whisperer',d:'Quarterbacks develop faster and throw more accurately',s:'o',fx:{qbxp:.3,acc:.07,cmp:.04}},
  GURU:{n:'Offensive Guru',d:'Receivers get open sooner; the offense scores more',s:'o',fx:{sep:.03,off:1.6}},
  AIR:{n:'Air Raid',d:'Pass-first: more passing yards, quicker receivers',s:'o',fx:{pass:.18,sep:.02,off:.6,run:-.08}},
  RUN:{n:'Run Game Architect',d:'Backs run harder; more rushing yards',s:'o',fx:{run:.2,brk:.04,off:.6}},
  TB:{n:'Trench Builder',d:'Both lines win up front: fewer sacks allowed, more sacks, a better run game',s:'a',fx:{prot:.35,sack:.15,run:.1}},
  ST:{n:'Special Teams Guru',d:'Surer kickers and sharper coverage units',s:'a',fx:{fg:.5,off:.3}},
  REC:{n:'Recruiting Ace',d:'More recruiting hours and more pull with prospects',s:'a',fx:{rec:.08,hrs:6}},
  PK:{n:'Portal King',d:'Transfers are more interested in his program',s:'a',fx:{portal:10}},
  DEV:{n:'Developer',d:'Players earn more XP and grow more in the offseason',s:'a',fx:{xp:.12,grow:.2}},
  MOT:{n:'Motivator',d:'Morale drops half as much after losses',s:'a',fx:{mor:.5}},
  CLK:{n:'Clock Manager',d:'Wins more of the close games',s:'a',fx:{close:.06}},
  DIS:{n:'Disciplinarian',d:'Fewer penalties',s:'a',fx:{pen:-.3}},
  HLT:{n:'Health First',d:'Half as many injuries',s:'a',fx:{inj:-.45}}};
const OLD_TRAIT={'Play Caller':'GURU','QB Guru':'QBW','Talent Spotter':'REC','Motivator':'MOT','Physio':'HLT','Ball Hawk':'TO','Run Stopper':'DM','Disciplinarian':'DIS','Recruiter':'REC','Special Teams Ace':'ST'};
const COACH_POOL={hc:['CLK','MOT','REC','PK','DEV','DIS','GURU','DM','QBW','TO','AIR','RUN','PR','TB','BLZ','ST'],oc:['QBW','GURU','AIR','RUN','REC','DEV','MOT','PK','ST','TB','CLK'],dc:['TO','DM','PR','BLZ','DIS','REC','DEV','HLT','ST','TB','MOT']};
/* the coach skill tree (PERKS, PERK_BY, buyPerk) lives in 04h-coaches.js */
const coachSalary=(role,r,t)=>{const f=t&&isFCS(t),p=t?t.prestige:3;return Math.round((role==='hc'?(f?120+r*60:p>=3?900+p*r*400:400+p*r*160):(f?50+r*25:150+r*r*(p>=3?85:40)))/10)*10};
function genCoach(role,q,o){o=o||{};const r=o.r||clamp(Math.round((q||3)+R(-.9,.9)),1,5),pool=COACH_POOL[role]||COACH_POOL.hc,tr=[pick(pool)];
  if(Math.random()<(role==='hc'?.2+.1*r:.04*r)){const x=pick(pool);if(x!==tr[0])tr.push(x)}
  return Object.assign({name:pick(FIRST)+' '+pick(LAST),age:rint(role==='hc'?36:30,role==='hc'?66:60),r,traits:tr,yrs:role==='hc'?rint(1,5):rint(2,5),sal:coachSalary(role,r,o.t)},role==='hc'?{ten:o.ten||0,sec:Math.round(clamp(55+gauss()*21,8,98))}:{})}
const staffQ=t=>.9+t.prestige*.72-(isFCS(t)?.7:0);
const genTeamStaff=t=>({hc:genCoach('hc',staffQ(t),{t,ten:rint(0,9)}),oc:genCoach('oc',staffQ(t)-.3,{t}),dc:genCoach('dc',staffQ(t)-.3,{t})});
const staffOf=(t,L)=>{L=L||LG;if(!t)return null;return L&&t.id===L.user&&L.staff?{hc:L.coach,oc:L.staff.oc,dc:L.staff.dc}:t.staff||null};
function perkFx(key,L){L=L||LG;let v=0;const c=L&&L.coach;if(c&&c.perks)for(const id of c.perks){const p=PERK_BY[id];if(p&&p.fx[key]!=null)v+=p.fx[key]}return v}
function coachMod(t,key){
  if(!t||!LG)return 1;const s=staffOf(t);let v=0;
  if(s)for(const role of ['hc','oc','dc']){const c=s[role];if(!c||!c.traits)continue;const w=(role==='hc'?.7:1)*(.8+.1*(c.r||3));
    for(const k of c.traits){const X=TRAITS[k];if(X&&X.fx[key]!=null&&(X.s==='a'||role==='hc'||(X.s==='o')===(role==='oc')))v+=X.fx[key]*w}}
  if(t.id===LG.user)v+=perkFx(key);
  const cap=MOD_CAP[key];if(cap!=null)v=clamp(v,-cap,cap);   /* no runaway stacking: staff traits + perks top out per effect */
  return 1+v;
}
const MOD_CAP={int:.5,fum:.6,to:.5,sack:.65,rush:.08,prot:.45,def:3.2,off:3.2,stop:.06,acc:.1,cmp:.06,sep:.05,pass:.25,run:.3,brk:.06,fg:.6,rec:.12,hrs:10,portal:16,xp:.25,grow:.35,qbxp:.4,mor:.7,close:.1,pen:.45,inj:.6,nil:.2};
/* old saves and new leagues: staffs for every team, old {name,r,trait} coordinators → traits, career fields, budget */
function ensureCareer(L){
  if(!L||!L.teams)return L;
  if(L.car!==1){
    for(const t of L.teams)if(!t.staff||!t.staff.hc)t.staff=genTeamStaff(t);
    const fix=(s,k)=>{if(s&&!s.traits){s.traits=[OLD_TRAIT[s.trait]||pick(COACH_POOL[k])];delete s.trait;s.age=s.age||rint(33,58);s.yrs=s.yrs||rint(2,4);s.sal=s.sal||coachSalary(k,s.r||2)}};
    if(L.staff){fix(L.staff.oc,'oc');fix(L.staff.dc,'dc')}
    if(L.pool)for(const k of ['oc','dc'])(L.pool[k]||[]).forEach(s=>fix(s,k));
    L.car=1;
  }
  if(L.car<2&&typeof coachMigrate==='function'){coachMigrate(L);L.car=2}   /* 04h: interim flags, renamed traits */
  const c=L.coach;if(c&&c.perks==null)Object.assign(c,{xp:0,lvl:1,sp:1,perks:[],traits:[],age:rint(38,47),yrs:5,sal:0});
  if(L.user!=null&&L.teams[L.user]){if(c&&!c.sal)c.sal=coachSalary('hc',3,L.teams[L.user]);if(!L.budget)setBudget(L,true)}
  return L;
}
/* trait badges (signature first, 04h coachBadge) and a staff row with the signature, rating, contract and what the traits do */
const traitTags=c=>(c.traits||[]).map((k,i)=>coachBadge(k,i?'2':'')).join('');
const coachRow=(role,c,extra)=>`<div class="lrow"><span class="l"><span class="tag">${role.toUpperCase()}</span><span><b>${esc(c.name)}</b>${c.int?' <small class="note">(interim)</small>':''} <span class="ovr">${tOvr99(c.r)}</span> <small class="note">age ${c.age} · ${c.yrs} yr${c.yrs===1?'':'s'} · ${money(c.sal)}/yr</small><br><span class="cb-row">${traitTags(c)}</span><br><small class="note">${(c.traits||[]).map(k=>TRAITS[k]?TRAITS[k].d:'').join('. ')}</small></span></span>${extra||''}</div>`;

/* ---------- NIL & revenue sharing: one yearly player-payment budget ($K) ----------
   revenue sharing (House settlement cap: $20.5M in 2025-26, +4% a year; ~75% goes to football) scaled by prestige and fan
   base, plus the booster collective (prestige, fans, success, facilities). Pays retention deals, transfers and NIL pitches. */
const revCap=L=>Math.round(20500*Math.pow(1.04,Math.max(0,(L.season||2026)-2025))*.75);
function teamBudget(L,t){const f=isFCS(t),pr=(t.prestige-1)/4,fans=clamp((t.cap||40000)/100000,0,1.1),g=t.rec?t.rec.w+t.rec.l:0,wp=g?t.rec.w/g:.5;
  return {rev:Math.round(revCap(L)*(f?.012+.02*pr:clamp(.05+.75*pr*pr+.2*fans,.05,1))),col:Math.round((f?120+300*pr:700+6500*pr*pr)*(.7+.3*fans)*(.8+.4*wp))}}
const teamPow=(L,t)=>{const b=teamBudget(L,t);return clamp((b.rev+b.col)/27000,0,1)*.45+(t.prestige-1)/4*.4+clamp((qOf(t)-1.5)/3.2,0,1)*.15};
function setBudget(L,mode){
  const u=L.teams[L.user];if(!u)return;const b=teamBudget(L,u),h=(L.history||[])[(L.history||[]).length-1]||{},fresh=mode===true,f=L.fac||{};
  const succ=fresh||mode==='move'?0:(h.champ?2000:0)+(h.madePO?1000:0)+(h.cc?500:0)+Math.max(0,(h.w||0)-7)*120;
  const col=Math.max(0,Math.round((b.col+succ+((L.fan||60)-60)*30+((f.stadium||1)+(f.training||1)+(f.rehab||1)-3)*200)*(1+perkFx('nil',L))));
  const carry=fresh||mode==='move'?0:Math.round(Math.max(0,L.nil||0)*.1);
  L.budget={yr:L.season+(L.phase==='offseason'?1:0),rev:b.rev,col,carry,total:b.rev+col+carry,ret:0,portal:0,rec:0};L.nil=L.budget.total;
}
const nilPower=L=>clamp((L.nil||0)/20000,0,1);
const spendNIL=(L,k,v)=>{L.nil-=v;if(L.budget)L.budget[k]=(L.budget[k]||0)+v};
/* an NIL pitch to a prospect (04b): paid from the budget, half again as strong */
function nilPitch(L,P){const st=typeof rcStars==='function'?rcStars(P.c):3,c=[0,10,25,60,180,450][st]||60;if((L.nil||0)<c)return 1;spendNIL(L,'rec',c);return 1.5}

/* ---------- coach XP, levels and the skill tree ---------- */
const lvlNeed=l=>100+50*l;
function coachXP(L,x){const c=L.coach;if(!c||c.perks==null)return;c.xp+=Math.round(x);while(c.xp>=lvlNeed(c.lvl)){c.xp-=lvlNeed(c.lvl);c.lvl++;c.sp++;L.news.unshift({t:`${c.name} reaches coach level ${c.lvl}: a skill point to spend on the Program tab.`,good:true})}}
const hotSeat=s=>s<15?['Scorching','hot']:s<30?['Hot','hot']:s<50?['Warm','warn']:s<80?['Cool','ok']:['Untouchable','gold'];
const tenureAt=L=>{let n=0;const h=L.history||[];for(let i=h.length-1;i>=0&&h[i].team===L.user;i--)n++;return n};

/* ---------- coaching carousel (reviews, firings, interims, hires, job offers): 04h-coaches.js ---------- */

/* ---------- transfer portal: windows, entries, retention, bidding, the board and results live in 04j-portal.js ---------- */

/* ---------- UI: Program tab cards (coach, tree, staff: 04h-coaches.js) ---------- */
function careerBudgetHTML(){
  const b=LG.budget||{rev:0,col:0,carry:0,total:LG.nil,ret:0,portal:0,rec:0},used=b.total?clamp((b.total-LG.nil)/b.total*100,0,100):0;
  return `<div class="card"><div class="setrow"><div class="h2">NIL &amp; revenue sharing</div><span class="pill gold">${money(LG.nil)} left</span></div>
    <div class="kv"><span>Revenue sharing</span><b>${money(b.rev)}</b></div><div class="kv"><span>Collective</span><b>${money(b.col)}</b></div>${b.carry?`<div class="kv"><span>Carried over</span><b>${money(b.carry)}</b></div>`:''}
    <div class="kv"><span>${b.yr||LG.season} player budget</span><b>${money(b.total)}</b></div>${meterHTML(100-used,'var(--ok)')}
    <div class="kv"><span>Spent</span><b>${money(b.ret+b.portal+b.rec)}</b></div><p class="note">Retention ${money(b.ret)} · transfers ${money(b.portal)} · recruit pitches ${money(b.rec)}</p>
    <p class="note">Reset each offseason: revenue sharing plus a collective that grows with prestige, fans, results and facilities. 10% of what’s left carries over.</p></div>`;
}
/* ---------- UI: offseason carousel and portal ---------- */
/* carouselHTML / bindCarousel: 04h-coaches.js · portalHTML / bindPortal: 04j-portal.js */
