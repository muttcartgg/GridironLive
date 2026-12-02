/* =========================================================
   02c · Roster & logo packs: real rosters, custom players, imported team logos
   Pack format (docs/PACKS.md): {"format":"gridiron-live-pack","version":2,"season":2026,
     "teams":[{school,mascot,abbr,espnId,primary,secondary,logo,logoDark,stadium,capacity,roster:[player…]}],
     "players":[{team,…player}]}   player: {name,pos,num,yr,rs,ht,wt,home,espnId, 14 attributes (1–5 or 25–99) and/or ovr (40–99)}
   The old v1 team pack ({conferences,teams:[…]} matched by order) still works through applyTeamPack.
   Nothing here ships real data: packs are files the user imports. Logos are only URLs (or data: URIs) from a pack.
   ========================================================= */
const PACK_KEY='gl.pack',PACK_ON='gl.packOn';
const PACK_POS={OT:'OL',OG:'OL',IOL:'OL',C:'OL',G:'OL',T:'OL',DE:'DL',DT:'DL',EDGE:'DL',NT:'DL',OLB:'LB',ILB:'LB',MLB:'LB',DB:'CB',FS:'S',SS:'S',SAF:'S',PK:'K',P:'K',HB:'RB',FB:'RB',ATH:'WR'};
const packPos=v=>{const s=String(v||'').toUpperCase().trim();return POS_ORDER.includes(s)?s:PACK_POS[s]||null};
const packNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/['ʻ’.]/g,'').replace(/&/g,' and ').replace(/\bst\b/g,'state').replace(/[^a-z0-9]+/g,' ').trim();
/* attribute from a pack: 1–5 as is, 25–99 converted back through a99 */
const packAttr=v=>{v=parseFloat(v);if(!(v>=1))return null;if(v<=5)return r1(v);if(v<=99)return r1(1+4*Math.pow(clamp((v-25)/74,0,1),1/.85));return null};
/* overall 40–99 (or 1–5) → the 1–5 quality that o99 maps to it */
const packQ=v=>{v=parseFloat(v);if(!(v>=1))return null;if(v<=5)return v;return clamp(1+4*Math.pow(clamp((v-45)/52,0,1),1/.9),1,5)};
const packJit=id=>(((id||0)*7919)%5-2)*.6;
/* quick overall of a pack entry without building a player (used to pick the best 60) */
function packEntryOvr(e,pos){const w=W8[pos];let s=0,n=0;for(const k in w){const a=packAttr(e[k]);if(a!=null){s+=a*w[k];n+=w[k]}}const q=packQ(e.ovr);return n>=.5?s/n:q!=null?q:2.2}

/* one pack entry → a full game player (every field genPlayer makes exists) */
function packPlayer(e,t){
  const pos=packPos(e.pos);if(!pos)return null;
  const has=ATTR_KEYS.filter(k=>packAttr(e[k])!=null),q=packQ(e.ovr);
  const p=genPlayer(pos,has.length?2.6:q!=null?q:qOf(t)-.3);
  const nm=String(e.name||((e.first||'')+' '+(e.last||''))).trim().split(/\s+/);p.first=(nm.shift()||'Player').slice(0,16);p.last=nm.join(' ').slice(0,22);
  const ys=String(e.yr==null?'':e.yr).toUpperCase();const yr=/^\d$/.test(ys)?+ys:YR.indexOf(ys.replace(/^RS[\s-]*/,''))+1;if(yr>=1&&yr<=4)p.yr=yr;
  p.rs=!!(e.rs===true||/^RS/.test(ys));
  const n=parseInt(e.num);p.num=n>=0&&n<=99?n:0;
  const ht=parseInt(e.ht),wt=parseInt(e.wt);if(ht>=60&&ht<=86)p.ht=ht;if(wt>=140&&wt<=420)p.wt=wt;
  if(e.home)p.home=String(e.home).slice(0,40);if(e.espnId)p.espnId=String(e.espnId).slice(0,14);p.real=true;
  if(has.length){
    /* attributes the pack leaves out are generated around the ones it gives */
    let s=0,c=0;for(const k of has){p[k]=packAttr(e[k]);if(W8[pos][k]){s+=p[k]-(BIAS[pos][k]||0);c++}}
    if(has.length<ATTR_KEYS.length){const base=c?s/c:2.6;for(const k of ATTR_KEYS)if(!has.includes(k))p[k]=r1(base+(BIAS[pos][k]||0)+R(-.4,.4))}
  }else if(q!=null){for(const k of ATTR_KEYS)p[k]=r1(q+(W8[pos][k]?.05:BIAS[pos][k]||0)+R(-.25,.25))}
  /* show the pack's overall exactly when it gives one (p.fine only shifts the displayed number) */
  const o=parseInt(e.ovr);if(o>=40&&o<=99){p.fine=clamp(o-(o99(ovr(p))+packJit(p.id)),-3,3)}
  return p;
}
/* best 60: every position minimum first, then the best of the rest (same rule as tools/data/build_pack.py) */
function packSelect(list){
  const by={};for(const e of list){const pos=packPos(e.pos);if(!pos)continue;(by[pos]=by[pos]||[]).push({e,pos,o:packEntryOvr(e,pos)})}
  const chosen=[],rest=[];let short=0;for(const pos of POS_ORDER){const L=(by[pos]||[]).sort((a,b)=>b.o-a.o);chosen.push(...L.slice(0,POS_COUNTS[pos]));rest.push(...L.slice(POS_COUNTS[pos]));short+=Math.max(0,POS_COUNTS[pos]-L.length)}
  rest.sort((a,b)=>b.o-a.o);const cap={QB:4,K:3},have={};chosen.forEach(x=>have[x.pos]=(have[x.pos]||0)+1);
  /* leave room for the walk-ons packRoster adds at positions the pack is short of */
  for(const x of rest){if(chosen.length>=ROSTER_CAP-short)break;if((have[x.pos]||0)>=(cap[x.pos]||99))continue;chosen.push(x);have[x.pos]=(have[x.pos]||0)+1}
  return chosen;
}
function packRoster(list,t){
  const out=[];for(const x of packSelect(list)){const p=packPlayer(x.e,t);if(p)out.push(p)}
  for(const pos of POS_ORDER){let have=out.filter(p=>p.pos===pos).length;while(have<POS_COUNTS[pos]){out.push(genPlayer(pos,qOf(t)-.5,rint(1,2)));have++}}
  assignNumbers({roster:out});return out;
}
const packIsV2=pk=>!!(pk&&!Array.isArray(pk)&&(pk.format==='gridiron-live-pack'||pk.version>=2));
/* which league team each pack team belongs to: ESPN id, then abbreviation (NCAA leagues), then school name */
function packMatch(L,pk){
  const byE={},byA={},byN={};for(const t of L.teams){if(t.espnId)byE[t.espnId]=t;byA[String(t.abbr).toUpperCase()]=t;byN[packNorm(t.city)]=t;byN[packNorm(t.city+' '+t.name)]=t}
  const real=L.kind!=='original',used=new Set(),pairs=[],miss=[];
  for(const e of (pk.teams||[])){if(!e)continue;
    const t=(e.espnId&&byE[e.espnId])||(real&&e.abbr&&byA[String(e.abbr).toUpperCase()])||byN[packNorm(e.school)]||byN[packNorm((e.school||'')+' '+(e.mascot||''))];
    if(t&&!used.has(t)){used.add(t);pairs.push([t,e])}else miss.push(e.school||e.abbr||'?')}
  return {pairs,miss};
}
const packTeamFor=(L,key)=>{const k=String(key||'');const u=k.toUpperCase(),n=packNorm(k);return L.teams.find(t=>String(t.abbr).toUpperCase()===u)||L.teams.find(t=>packNorm(t.city)===n||packNorm(t.city+' '+t.name)===n)||null};
const safeURL=u=>typeof u==='string'&&/^(https:\/\/|data:image\/)/i.test(u)&&u.length<400000?u:null;
/* custom players are always added; a full roster drops its weakest spare player at that position (or overall) */
function packAddCustom(L,list,keepUser){
  let n=0;const touched=new Set();
  for(const e of (list||[])){if(!e)continue;const t=packTeamFor(L,e.team);if(!t||(keepUser&&t.id===L.user&&e.team==null))continue;const p=packPlayer(e,t);if(!p)continue;
    if(t.roster.length>=ROSTER_CAP){const same=t.roster.filter(x=>x.pos===p.pos&&!x.custom);const pool=same.length>POS_COUNTS[p.pos]?same:t.roster.filter(x=>!x.custom&&t.roster.filter(y=>y.pos===x.pos).length>POS_COUNTS[x.pos]);
      const drop=pool.sort((a,b)=>ovr(a)-ovr(b))[0];if(drop)t.roster=t.roster.filter(x=>x!==drop)}
    p.custom=true;t.roster.push(p);touched.add(t);n++}
  for(const t of touched){t.dco=null;assignNumbers(t)}return n;
}
/* coaches from a pack: teams[].coaches {hc,oc,dc: {name, rating 1–5, traits (names or keys), age?, interim?}} */
const packTrait=v=>{const s=String(v||'').trim();if(TRAITS[s.toUpperCase()])return s.toUpperCase();const k=Object.keys(TRAITS).find(k=>TRAITS[k].n.toLowerCase()===s.toLowerCase());return k||OLD_TRAIT[s]||null};   /* renamed traits (04c OLD_TRAIT) still import */
function packCoaches(L,t,co,keepUser){
  if(!co||typeof co!=='object'||!t.staff)return 0;let n=0;
  for(const role of ['hc','oc','dc']){const e=co[role];if(!e||!e.name)continue;if(L.user===t.id&&(role==='hc'||keepUser))continue;
    const c=genCoach(role,staffQ(t),{t});c.name=String(e.name).slice(0,40)+(e.interim?' (interim)':'');const r=parseInt(e.rating);if(r>=1&&r<=5){c.r=r;c.sal=coachSalary(role,r,t)}
    const tr=(Array.isArray(e.traits)?e.traits:[]).map(packTrait).filter(Boolean).slice(0,2);if(tr.length)c.traits=[...new Set(tr)];const a=parseInt(e.age);if(a>=25&&a<=85)c.age=a;
    if(role==='hc'&&parseInt(e.since)>1950)c.ten=clamp((L.season||2026)-parseInt(e.since),0,40);c.real=true;
    if(L.user===t.id&&L.staff)L.staff[role]=c;else t.staff[role]=c;n++}
  return n;
}
/* apply a v2 pack to league L. opts: {keepUser, meta (stadium names), logos} → summary */
function applyRosterPack(L,pk,opts){
  opts=opts||{};const {pairs,miss}=packMatch(L,pk);let players=0,logos=0,coaches=0;ensureCareer(L);
  for(const [t,e] of pairs){
    if(opts.coaches!==false&&e.coaches)coaches+=packCoaches(L,t,e.coaches,opts.keepUser);
    const lg=safeURL(e.logo),ld=safeURL(e.logoDark);if(opts.logos!==false&&(lg||ld)){t.logo=lg||ld;t.logoDark=ld||lg;logos++}
    if(e.espnId)t.espnId=String(e.espnId);
    if(opts.meta!==false&&e.stadium){t.stadium=String(e.stadium).slice(0,40);const c=parseInt(e.capacity);if(c>=1000&&c<=200000)t.cap=c}
    if(opts.meta!==false&&typeof e.entrance==='string'&&e.entrance)t.entrance=e.entrance.toLowerCase().slice(0,40);   /* 08y team entrance traditions */
    if(Array.isArray(e.roster)&&e.roster.length&&!(opts.keepUser&&t.id===L.user)){t.roster=packRoster(e.roster,t);t.dco=null;players+=t.roster.length}
    if(Array.isArray(e.loc)&&e.loc.length>=4&&Number.isFinite(+e.loc[0])&&Number.isFinite(+e.loc[1]))t.loc=[+e.loc[0],+e.loc[1],+e.loc[2]||0,String(e.loc[3]).slice(0,40),['dome','retractable'].includes(e.loc[4])?e.loc[4]:'open'];   /* 03c climate */
  }
  /* 03c: the pack's rivalries, sites and protected opponents; a league that has not started yet gets a schedule on those rules */
  if(typeof rivApplyPack==='function'&&L.kind==='ncaa')try{if(rivApplyPack(L,pk)&&L.phase==='regular'&&L.week===0&&!(L.weeks||[]).some(w=>w.games.some(g=>g.hs!=null)))buildSchedule(L)}catch(err){console.error(err)}
  const custom=packAddCustom(L,pk.players,false);
  if(L.user!=null&&L.teams[L.user]&&Array.isArray(L.captains)){const u=L.teams[L.user];const ids=new Set(u.roster.map(p=>p.id));if(!L.captains.every(id=>ids.has(id)))L.captains=u.roster.filter(p=>p.yr>=3).sort((a,b)=>ovr(b)-ovr(a)).slice(0,2).map(p=>p.id)}
  invalidate();if(typeof updateRankings==='function'&&L.weeks)try{updateRankings(L)}catch(err){console.error(err)}
  L.pack={name:String(pk.name||'Imported pack').slice(0,60),season:pk.season||null,teams:pairs.length};
  const std=stdList(pk)?applyStadiums(L,stdList(pk)).teams:0;
  const fsn=typeof fsList==='function'&&fsList(pk)?fsSave(fsList(pk)):0;   // 07b fight songs
  return {teams:pairs.length,miss,players,logos,custom,coaches,std,fs:fsn};
}

/* ---------- real stadiums: {"format":"gridiron-live-stadiums","version":1,"stadiums":[…]} on its own or as "stadiums" in a roster pack ----------
   Entries match teams like pack teams (espnId, abbr in "team", school). Each match sets t.stadium/t.cap and t.std, the compact
   design 08g draws: {v:1, sh bowl|horse|u|side, d far-side decks 1–3, L/R end codes (L large, M medium, S small, B hill, X building,
   O open) as seen from across the press box, bd video-board end 'L'|'R'|'', ft signature features, sc seats ['#s1','#s2']|'metal'|
   'primary'|null, tf special turf color, gr 1 natural grass, rf 1 dome, cap, el elevation ft}. Saved with the dynasty (team field)
   and, when chosen, in KV for new dynasties. LG.settings.realStadiums===false draws the generic stadium instead.
   v:2 (what stdCompact writes now; v:1 still reads everywhere) adds d2 the decks across from the press box, bs a video board
   on a sideline ('N' behind the TV camera, 'F' over the press box), every feature in ft, ct "City, ST" and op the year opened.
   stdRefresh recomputes a saved dynasty's v:1 designs from the copy kept in KV when it loads (08t-stadium3d builds the 3D model).
   v:3: an entry with "model" (schema v3: per-side tiers, corners, facade, seats, field, surroundings, landmarks) keeps the
   model OUT of the dynasty save: each one sits in KV under gl.s3.<key> (one small key per stadium, so iOS injects it at
   launch) with an index (gl.s3i: key → espnId, abbr, school). t.std becomes {v:3, the v:2 fields, mk the key, mh a hash of the
   model}; 08t-stadium3d reads the model when it builds and falls back to the v:2 build without it. Saving or applying a pack
   with models upgrades the dynasty in play, and stdRefresh upgrades any saved dynasty when it loads (matched by the index). */
const STD_KEY='gl.std',STD_ON='gl.stdOn',STD_FT=['hedges','hill','turf','checker','mountains','water','skyline','trees','tower','arches','cards','pyro','dome','board','canopy'];
const stdList=pk=>pk&&!Array.isArray(pk)&&Array.isArray(pk.stadiums)&&pk.stadiums.length?pk.stadiums:null;
const stdIsFile=pk=>!!(stdList(pk)&&!(Array.isArray(pk.teams)&&pk.teams.length)&&!(Array.isArray(pk.players)&&pk.players.length));
const S3M_IDX='gl.s3i',S3M_PRE='gl.s3.',S3MC=new Map();
const s3mKey=e=>{const id=parseInt(e&&e.espnId);return id>0?'e'+id:e&&(e.team||e.abbr)?'a'+String(e.team||e.abbr).replace(/[^A-Za-z0-9]/g,'').slice(0,12):'s'+packNorm(e&&e.school||'').replace(/[^a-z0-9]/g,'').slice(0,24)};
const s3mHash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=Math.imul(h,33)^s.charCodeAt(i);return (h>>>0).toString(36)};
const s3mOk=m=>!!(m&&typeof m==='object'&&!Array.isArray(m)&&m.v===3&&m.stands&&typeof m.stands==='object');
function stdModelIdx(){try{const j=JSON.parse(KV.get(S3M_IDX)||'null');return j&&typeof j==='object'&&!Array.isArray(j)?j:{}}catch(e){return {}}}
/* the raw JSON of a kept model ('' when none) and the parsed model (cached for the session) */
function stdModelRaw(k){return k?KV.get(S3M_PRE+k)||'':''}
function stdModelGet(k){if(!k)return null;if(S3MC.has(k))return S3MC.get(k);let m=null;try{m=JSON.parse(stdModelRaw(k)||'null')}catch(e){m=null}if(!s3mOk(m))m=null;S3MC.set(k,m);return m}
/* keep every v:3 model of a stadiums list (notes dropped); returns how many */
function stdModels(list){const idx=stdModelIdx();let n=0;
  for(const e of list||[]){if(!e||!s3mOk(e.model))continue;const k=s3mKey(e),{notes,...m}=e.model,s=JSON.stringify(m);if(s.length>12000)continue;
    if(KV.get(S3M_PRE+k)!==s)KV.set(S3M_PRE+k,s);S3MC.delete(k);idx[k]=[parseInt(e.espnId)||0,String(e.team||e.abbr||'').slice(0,12),String(e.school||'').slice(0,40)];n++}
  if(n)KV.set(S3M_IDX,JSON.stringify(idx));return n}
function stdModelsClear(){for(const k of Object.keys(stdModelIdx()))KV.set(S3M_PRE+k,null);KV.set(S3M_IDX,null);S3MC.clear()}
/* the v:2 fields from a model alone (an entry without "architecture") */
function stdFromModel(e,m){const st=m.stands||{},ps=['N','E','S','W'].includes(m.pressSide)?m.pressSide:'W',opp={N:'S',S:'N',E:'W',W:'E'}[ps],cw={N:'E',E:'S',S:'W',W:'N'}[ps],ccw={N:'W',W:'S',S:'E',E:'N'}[ps];
  const rows=s=>(Array.isArray(s&&s.tiers)?s.tiers:[]).reduce((a,t)=>a+(+(t&&t.rows)||0),0),code=s=>{const ty=s&&s.type;if(ty==='hill')return 'B';if(ty==='building')return 'X';if(ty==='open'||ty==='plaza'||!s)return 'O';const r=rows(s);return r>=45?'L':r>=20?'M':'S'};
  const C=m.corners||{},full=Object.values(C).filter(x=>x==='full').length,L=code(st[ccw]),R=code(st[cw]),ends=[L,R].filter(c=>'LMS'.includes(c)).length;
  const sh=!ends?'side':ends===2&&full>=3?'bowl':ends===1&&full>=2?'horse':ends===2?'bowl':'u';
  const tiers=s=>clamp((Array.isArray(s&&s.tiers)?s.tiers.length:0)||1,1,3),bdOn=s=>!!(s&&s.board);
  const lm=Array.isArray(m.landmarks)?m.landmarks:[],su=Array.isArray(m.surround)?m.surround:[],fe=m.field||{},se=m.seats||{},hx=/^#[0-9a-f]{6}$/i;
  const ft=[...new Set([lm.includes('hedges')&&'hedges',lm.includes('tower')&&'tower',lm.includes('arch')&&'arches',su.includes('mountains')&&'mountains',(su.includes('lake')||su.includes('river')||su.includes('ocean'))&&'water',
    (su.includes('city')||lm.includes('skyline'))&&'skyline',su.includes('trees')&&'trees',(m.roof==='dome'||m.roof==='retractable')&&'dome',fe.endzones==='checker'&&'checker',L==='B'||R==='B'?'hill':''].filter(Boolean))];
  const sc=Array.isArray(se.colors)&&se.colors.length>=2&&se.colors.slice(0,2).every(c=>hx.test(c))?se.colors.slice(0,2):null;
  return {v:2,sh,d:tiers(st[ps]),d2:tiers(st[opp]),L,R,bd:bdOn(st[ccw])?'L':bdOn(st[cw])?'R':'',bs:!bdOn(st[ccw])&&!bdOn(st[cw])?(bdOn(st[ps])?'F':bdOn(st[opp])?'N':''):'',ft,sc,
    tf:hx.test(fe.color||'')?fe.color:hx.test(e.turf||'')?e.turf:'',gr:(fe.surface||e.surface)==='grass'?1:0,rf:m.roof==='dome'||m.roof==='retractable'?1:0,
    cap:clamp(parseInt(e.capacity)||40000,5000,120000),el:clamp(parseInt(e.elevation_ft)||0,0,12000),ct:[e.city,e.state].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().slice(0,28)).join(', '),op:clamp(parseInt(e.opened)||0,0,2100)}}
/* v:3 when a model is kept for this entry (from this import or an earlier one) */
function stdV3(s,k){const raw=stdModelRaw(k);if(!s||!raw||!stdModelGet(k))return s;return Object.assign(s,{v:3,mk:k,mh:s3mHash(raw)})}
function stdCompact(e){
  const a=e&&e.architecture;if(!a||typeof a!=='object'){const m=e&&s3mOk(e.model)?e.model:e?stdModelGet(s3mKey(e)):null;return m?stdV3(stdFromModel(e,m),s3mKey(e)):null}
  return stdV3(stdCompact2(e,a),s3mKey(e))}
function stdCompact2(e,a){const v=a.view||{},ends=a.ends||{},hx=/^#[0-9a-f]{6}$/i;
  const code=x=>({large:'L',medium:'M',small:'S',hill:'B',building:'X',open:'O'})[x]||'M';
  const ft=[...new Set((Array.isArray(a.features)?a.features:[]).filter(f=>STD_FT.includes(f)))];
  const sc=Array.isArray(a.seats)&&a.seats.length===2&&a.seats.every(c=>hx.test(c))?a.seats.slice():a.seats==='metal'||a.seats==='primary'?a.seats:null;
  const vb=a.videoBoard,dk=a.decks||{},far=v.far||a.pressBox,opp={N:'S',S:'N',E:'W',W:'E'}[far];
  const ct=[e.city,e.state].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().slice(0,28)).join(', ');
  return {v:2,sh:['bowl','horse','u','side'].includes(a.shape)?a.shape:'bowl',d:clamp(parseInt(dk.pressSide)||2,1,3),d2:clamp(parseInt(dk.otherSide)||1,1,3),L:code(ends[v.left]),R:code(ends[v.right]),
    bd:vb&&vb===v.left?'L':vb&&vb===v.right?'R':'',bs:vb&&vb!==v.left&&vb!==v.right?(vb===far?'F':vb===opp?'N':''):'',ft,sc,tf:hx.test(e.turf||'')?e.turf:'',gr:e.surface==='grass'?1:0,
    rf:e.roof==='dome'||ft.includes('dome')?1:0,cap:clamp(parseInt(e.capacity)||40000,5000,120000),el:clamp(parseInt(e.elevation_ft)||0,0,12000),
    ct,op:clamp(parseInt(e.opened)||0,0,2100)};
}
const stdMatch=(L,list)=>packMatch(L,{teams:list.filter(e=>e&&typeof e==='object').map(e=>({...e,abbr:e.abbr||e.team}))});
function applyStadiums(L,list){
  stdModels(list);const {pairs,miss}=stdMatch(L,list);let n=0;
  for(const [t,e] of pairs){const s=stdCompact(e);if(!s)continue;t.std=s;n++;if(e.name)t.stadium=String(e.name).slice(0,40);const c=parseInt(e.capacity);if(c>=1000&&c<=200000)t.cap=c}
  if(typeof STAD!=='undefined')STAD.key='';if(typeof FLD!=='undefined')FLD.key='';
  return {teams:n,miss};
}
/* kept for new dynasties: only what applyStadiums needs (about 20 KB) */
function stdSave(list){stdModels(list);const c=list.filter(e=>e&&(e.architecture||s3mOk(e.model))).map(e=>({team:e.team||e.abbr,school:e.school,espnId:e.espnId,name:e.name,city:e.city,state:e.state,opened:e.opened,capacity:e.capacity,turf:e.turf,surface:e.surface,roof:e.roof,elevation_ft:e.elevation_ft,architecture:e.architecture}));
  KV.set(STD_KEY,JSON.stringify(c));KV.set(STD_ON,'1');return c.length}
function stdLoadSaved(){try{const raw=KV.get(STD_KEY);const c=raw?JSON.parse(raw):null;return Array.isArray(c)?c:null}catch(e){console.error(e);return null}}
const stdSavedOn=()=>KV.has(STD_KEY)&&KV.get(STD_ON)!=='0';
/* a dynasty saved before v:2: its designs are recomputed from the saved copy (names and capacities stay as they are) */
function stdRefresh(L){if(!L||L.kind!=='ncaa'||!Array.isArray(L.teams))return 0;let n=0;
  if(L.teams.some(t=>t.std&&t.std.v===1)){const c=KV.has(STD_KEY)?stdLoadSaved():null;
    if(c)try{for(const [t,e] of stdMatch(L,c).pairs){if(!t.std||t.std.v!==1)continue;const s=stdCompact(e);if(s){t.std=s;n++}}}catch(e){console.error(e)}}
  /* v:3 models kept in KV (matched through the index, no big copy needed): upgrade a v:1/v:2 design, follow a re-imported model */
  const idx=stdModelIdx(),ks=Object.keys(idx);if(!ks.length||!L.teams.some(t=>t.std))return n;
  try{for(const [t,e] of packMatch(L,{teams:ks.map(k=>({mk:k,espnId:idx[k][0]||undefined,abbr:idx[k][1],school:idx[k][2]}))}).pairs){const sd=t.std;if(!sd)continue;
    const raw=stdModelRaw(e.mk);if(!raw||!stdModelGet(e.mk))continue;const mh=s3mHash(raw);if(sd.v===3&&sd.mk===e.mk&&sd.mh===mh)continue;t.std=Object.assign({},sd,{v:3,mk:e.mk,mh});n++}}catch(e){console.error(e)}
  return n}
function stdAutoApply(L){if(!L||L.kind!=='ncaa'||!stdSavedOn())return false;const c=stdLoadSaved();if(!c)return false;try{applyStadiums(L,c);return true}catch(e){console.error(e);return false}}
/* summary for the preview, without touching the league */
function packPreview(L,pk){
  if(Array.isArray(pk))pk={players:pk};
  if(!packIsV2(pk)&&Array.isArray(pk.teams))return {v1:true,teams:Math.min(pk.teams.length,L.teams.length)};
  const {pairs,miss}=packMatch(L,pk);let players=0,logos=0,coaches=0;for(const [,e] of pairs){players+=Array.isArray(e.roster)?e.roster.length:0;if(safeURL(e.logo)||safeURL(e.logoDark))logos++;if(e.coaches)coaches+=['hc','oc','dc'].filter(k=>e.coaches[k]&&e.coaches[k].name).length}
  const cust=(pk.players||[]).filter(e=>e&&packTeamFor(L,e.team)).length;
  const sc=realSchedOK(pk.schedule)?{season:pk.schedule.season||pk.season||2026,through:pk.schedule.through|0}:null;
  const sl=stdList(pk),sm=sl?stdMatch(L,sl):null;
  return {v1:false,pk,teams:pairs.length,total:(pk.teams||[]).length,miss,players,logos,coaches,custom:cust,customMiss:(pk.players||[]).length-cust,sched:sc,
    std:sm?{teams:sm.pairs.length,total:sl.length,miss:sm.miss}:null,stdOnly:stdIsFile(pk),
    fs:typeof fsPreview==='function'?fsPreview(L,pk):null,fsOnly:typeof fsIsFile==='function'&&fsIsFile(pk)};
}

/* ---------- saved pack for new dynasties (compressed in KV; only the 60 players each team would use) ---------- */
function packSave(pk){
  const A=ATTR_KEYS;const enc=e=>{const pos=packPos(e.pos);const a=A.map(k=>{const v=packAttr(e[k]);return v==null?'':Math.round(v*10)}).join('.');return [String(e.name||'').slice(0,40),pos,e.num==null?'':e.num,e.yr==null?'':e.yr,e.ht||'',e.wt||'',e.home||'',a,e.ovr||'',e.rs?1:0,e.espnId||'']};
  const c={v:2,name:pk.name||'Imported pack',season:pk.season||null,teams:(pk.teams||[]).map(t=>({school:t.school,mascot:t.mascot,abbr:t.abbr,espnId:t.espnId,logo:safeURL(t.logo),logoDark:safeURL(t.logoDark),stadium:t.stadium,capacity:t.capacity,entrance:typeof t.entrance==='string'?t.entrance.slice(0,40):undefined,coaches:t.coaches&&typeof t.coaches==='object'?t.coaches:undefined,
    loc:Array.isArray(t.loc)?t.loc.slice(0,5):undefined,r:Array.isArray(t.roster)?packSelect(t.roster).map(x=>enc(x.e)):[]})),players:(pk.players||[]).slice(0,600)};
  const sc=pk.schedule;if(realSchedOK(sc)){c.schedule={season:sc.season||pk.season||null,through:sc.through|0,updated:sc.updated||'',games:sc.games.slice(0,4000)};
    if((sc.fmt|0)>=2)Object.assign(c.schedule,{fmt:sc.fmt|0,cal:Array.isArray(sc.cal)?sc.cal.slice(0,20):undefined,sites:Array.isArray(sc.sites)?sc.sites.slice(0,60):undefined,rules:sc.rules&&typeof sc.rules==='object'?sc.rules:undefined})}
  if(Array.isArray(pk.rivalries))c.rivalries=pk.rivalries.slice(0,400);
  const raw='Z:'+LZString.compressToBase64(JSON.stringify(c));
  if(raw.length>6e6)throw new Error('This pack is too big to keep for new dynasties.');
  if(stdList(pk))stdSave(stdList(pk));
  if(typeof fsList==='function'&&fsList(pk))fsSave(fsList(pk));
  KV.set(PACK_KEY,raw);KV.set(PACK_ON,'1');KV.set(REAL_KEY,c.schedule?JSON.stringify({season:c.schedule.season||2026,through:c.schedule.through,n:c.schedule.games.length,fmt:c.schedule.fmt||1}):null);return raw.length;
}
function packLoadSaved(){
  try{const raw=KV.get(PACK_KEY);if(!raw)return null;const c=unpack(raw);if(!c||!Array.isArray(c.teams))return null;
    const dec=r=>{const e={name:r[0],pos:r[1],num:r[2]===''?null:r[2],yr:r[3],ht:r[4],wt:r[5],home:r[6],ovr:r[8],rs:!!r[9],espnId:r[10]};String(r[7]).split('.').forEach((v,i)=>{if(v!=='')e[ATTR_KEYS[i]]=v/10});return e};
    return {format:'gridiron-live-pack',version:2,name:c.name,season:c.season,teams:c.teams.map(t=>({...t,roster:(t.r||[]).map(dec)})),players:c.players||[],schedule:c.schedule||null,rivalries:Array.isArray(c.rivalries)?c.rivalries:undefined}}
  catch(e){console.error(e);return null}
}
const packSavedOn=()=>KV.has(PACK_KEY)&&KV.get(PACK_ON)!=='0';
/* new NCAA dynasties start from the saved pack when it is on */
function packAutoApply(L){if(!L||L.kind!=='ncaa')return false;let ok=false;
  if(packSavedOn()){const pk=packLoadSaved();if(pk)try{applyRosterPack(L,pk,{});ok=true}catch(e){console.error(e)}}
  stdAutoApply(L);return ok}   /* saved stadiums go on after the pack (their names win over the pack's venue names) */

/* ---------- import UI ---------- */
function openRosterImport(L,done,opt){
  opt=opt||{};const live=typeof LG!=='undefined'&&LG&&L===LG;let pk=null,pv=null;
  const render=()=>{
    const p=pv;let prev='';
    const stdK=(p&&p.std?`<div><em>Stadiums</em><b>${p.std.teams}<small>/${p.std.total}</small></b></div>`:'')+(typeof fsKpi==='function'?fsKpi(p):'');
    if(p&&p.v1)prev=`<div class="ri-prev"><b>Old-style team pack</b><p class="note">${p.teams} schools, matched by their order in the list.</p></div>`;
    else if(p&&p.fsOnly)prev=fsPrevHTML(p);
    else if(p&&p.stdOnly)prev=`<div class="ri-prev"><div class="kpis">${stdK}</div><p class="note">Real stadium designs: names, capacities and a drawn version of each stadium (shape, decks, open ends, video board, seats, turf and signature touches). Turn them off any time in Settings › Rosters &amp; data.</p>
      ${p.std.miss.length?`<p class="note">Not in this league (skipped): ${esc(p.std.miss.slice(0,8).join(', '))}${p.std.miss.length>8?` and ${p.std.miss.length-8} more`:''}</p>`:''}
      ${live?`<label class="ri-opt"><input type="checkbox" id="riCur" ${L.live?'disabled':'checked'}> Apply to this dynasty now${L.live?' (finish the game in progress first)':''}</label>`:''}
      ${p.std.teams?`<label class="ri-opt"><input type="checkbox" id="riSave" checked> Use for new dynasties</label>`:''}</div>`;
    else if(p)prev=`<div class="ri-prev"><div class="kpis"><div><em>Teams matched</em><b>${p.teams}<small>/${p.total}</small></b></div><div><em>Players</em><b>${p.players.toLocaleString()}</b></div><div><em>Logos</em><b>${p.logos}</b></div><div><em>Coaches</em><b>${p.coaches||0}</b></div><div><em>Custom players</em><b>${p.custom}</b></div>${stdK}</div>
      ${p.miss.length?`<p class="note">Not in this league (skipped): ${esc(p.miss.slice(0,8).join(', '))}${p.miss.length>8?` and ${p.miss.length-8} more`:''}</p>`:''}${p.customMiss?`<p class="note">${p.customMiss} custom player${p.customMiss>1?'s have':' has'} no matching team.</p>`:''}${p.sched?`<p class="note">Includes the real ${p.sched.season} schedule with results through week ${p.sched.through}: keep "Use for new dynasties" on, then pick Real ${p.sched.season} on the new-dynasty screen.</p>`:''}
      ${live?`<label class="ri-opt"><input type="checkbox" id="riCur" ${L.live?'disabled':'checked'}> Apply to this dynasty now${L.live?' (finish the game in progress first)':''}</label>
      <label class="ri-opt"><input type="checkbox" id="riKeep" checked> Keep my team's roster</label>`:''}
      ${p.teams&&(p.pk.teams||[]).length||p.std&&p.std.teams?`<label class="ri-opt"><input type="checkbox" id="riSave" checked> Use for new dynasties</label>`:''}</div>`;
    openModal(`<div class="eyebrow">Rosters &amp; logos</div><div class="h2">Import rosters &amp; logos</div>
      <p class="note">Choose a roster pack, a stadiums file or a fight-songs file (.json) saved in Files, or paste one below. A pack replaces players and coaching staffs, adds custom players and links team logos; a stadiums file gives teams their real stadium designs. School names and colors stay as they are.</p>
      <div class="btns"><label class="btn light ri-file">Choose file…<input type="file" id="riFile" accept=".json,application/json,text/plain" hidden></label></div>
      <textarea id="riPaste" placeholder='{"format":"gridiron-live-pack","version":2,…}  or a custom players list'></textarea>
      <div class="btns"><button class="btn ghost sm" id="riRead">Read pasted text</button></div>
      <p class="note" id="riErr"></p>${prev}
      <div class="btns">${p?`<button class="btn" id="riGo">${p.v1?'Apply team pack':'Import'}</button>`:''}<button class="btn ghost" id="riX">${p?'Cancel':'Close'}</button></div>`);
    on('riX',closeModal);
    const err=m=>{$('#riErr').textContent=m};
    const take=txt=>{try{let j=JSON.parse(String(txt).replace(/^﻿/,''));if(Array.isArray(j))j={players:j};if(!j||typeof j!=='object'||!(Array.isArray(j.teams)||Array.isArray(j.players)||stdList(j)||(typeof fsList==='function'&&fsList(j))))throw new Error('shape');pk=j;pv=packPreview(L,j);render()}
      catch(e){pk=pv=null;err(e.message==='shape'?'That JSON has no "teams", "players", "stadiums" or "songs" list.':'That isn’t valid JSON. Check that you copied all of it.')}};
    const f=$('#riFile');f.onchange=()=>{const file=f.files&&f.files[0];if(!file)return;if(file.size>40e6){err('That file is too big (40 MB max).');return}err('Reading '+file.name+'…');const rd=new FileReader();rd.onload=()=>take(rd.result);rd.onerror=()=>err('That file could not be read.');rd.readAsText(file)};
    on('riRead',()=>{const v=$('#riPaste').value.trim();if(!v){err('Paste a pack first.');return}take(v)});
    on('riGo',()=>{const b=$('#riGo');b.disabled=true;b.textContent='Importing…';setTimeout(()=>{try{
      if(pv.v1){applyTeamPack(L,pk,{regen:opt.regen||L.phase==='regular'&&L.week===0});closeModal();done&&done();return}
      const save=!!($('#riSave')&&$('#riSave').checked),keep=live&&$('#riKeep')&&$('#riKeep').checked;
      const cur=live?!!($('#riCur')&&$('#riCur').checked&&!L.live):!(opt.setup&&save);
      let msg=[],saved=false;
      if(pv.fsOnly){msg.push(`${fsSave(fsList(pk))} fight songs`);saved=true}
      else if(cur&&pv.stdOnly){const s=applyStadiums(L,stdList(pk));msg.push(`${s.teams} stadiums`)}
      else if(cur){const s=applyRosterPack(L,pk,{keepUser:keep});msg.push(`${s.teams} teams updated`+(s.coaches?`, ${s.coaches} coaches`:'')+(s.custom?`, ${s.custom} custom players`:'')+(s.std?`, ${s.std} stadiums`:'')+(s.fs?`, ${s.fs} fight songs`:''))}
      if(save&&!pv.fsOnly){try{if(pv.stdOnly)stdSave(stdList(pk));else packSave(pk);saved=true;msg.push('saved for new dynasties')}catch(e){msg.push(e.message)}}
      if(saved&&!cur&&live&&stdList(pk)){const u=stdRefresh(L);if(u){if(typeof STAD!=='undefined')STAD.key='';msg.push(`${u} stadiums upgraded`)}}
      /* installed but not applied: this dynasty still gets the logos and stadium names (nothing else) */
      if(live&&!pv.fsOnly&&!pv.stdOnly&&Array.isArray(pk.teams)){if(cur){if(L.settings)L.settings.packMeta=1}else if(saved){const n=packFillMeta(L,pk);if(n)msg.push(`logos and stadium names for ${n} teams`)}}
      closeModal();toast(msg.join(' · ')||'Nothing to import');done&&done({saved,applied:cur})}catch(e){console.error(e);b.disabled=false;b.textContent='Import';err('Import failed: '+e.message)}},30)});
  };render();
}
/* the old entry point (League tab and the setup screen) now opens the same importer */
function openPackImport(L,done,regen){openRosterImport(L,done,{regen})}
function openRosterExport(){
  const u=T(LG.user);const out={format:'gridiron-live-pack',version:2,season:LG.season,name:teamName(u)+' roster',teams:[{school:u.city,mascot:u.name,abbr:u.abbr,primary:u.c1,secondary:u.c2,...(u.logo?{logo:u.logo,logoDark:u.logoDark}:{}),
    roster:u.roster.map(p=>{const e={name:fullName(p),pos:p.pos,num:p.num,yr:YR[clamp(p.yr,1,4)-1],rs:!!p.rs,ht:p.ht,wt:p.wt,home:p.home};for(const k of ATTR_KEYS)e[k]=p[k];e.ovr=ovr99(p);return e})}]};
  const txt=JSON.stringify(out,null,1);let url='';try{url=URL.createObjectURL(new Blob([txt],{type:'application/json'}))}catch(e){}
  openModal(`<div class="eyebrow">Rosters &amp; logos</div><div class="h2">Export my roster</div><p class="note">${u.roster.length} players as a roster pack. Save the file, or copy the text (on iPhone: Copy, then paste into a note or the Files app).</p>
    <textarea id="rxOut" readonly>${esc(txt)}</textarea><div class="btns">${url?`<a class="btn light" id="rxDl" href="${url}" download="${esc(u.abbr.toLowerCase())}-roster-${LG.season}.json">Save file</a>`:''}<button class="btn ghost" id="rxCopy">Copy</button><button class="btn ghost" id="rxX">Done</button></div>`);
  on('rxX',()=>{closeModal();if(url)setTimeout(()=>URL.revokeObjectURL(url),1000)});
  on('rxCopy',()=>{const ta=$('#rxOut');const sel=()=>{ta.focus();ta.select();ta.setSelectionRange(0,ta.value.length);try{document.execCommand('copy');toast('Copied')}catch(e){toast('Select all and copy')}};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(ta.value).then(()=>toast('Copied'),sel);else sel()});
}
/* setup screen: the saved pack switch + the import button (rendered inside the League card) */
function packSetupHTML(st){
  const has=KV.has(PACK_KEY);
  return `<div class="setrow"><span class="eyebrow">Real rosters &amp; logos</span><span style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${has&&st.league==='ncaa'?`<span class="seg" id="packOnSeg">${[['1','On'],['0','Off']].map(([v,l])=>`<button data-v="${v}" aria-pressed="${(KV.get(PACK_ON)!=='0')===(v==='1')}">${l}</button>`).join('')}</span>`:''}<button class="btn sm ghost" id="packImp">Import rosters &amp; logos</button></span></div>
    ${has&&st.league==='ncaa'&&packSavedOn()&&st.L.pack?`<p class="note">Using ${esc(st.L.pack.name)}: ${st.L.pack.teams} teams with imported rosters.</p>`:''}${realSetupHTML(st)}`;
}
/* the real-season option: only with a saved pack that carries season data, applied to this NCAA setup league */
const realSetupOn=st=>!!(st&&st.league==='ncaa'&&packSavedOn()&&st.L&&st.L.pack&&realSeasonSummary());
function realSetupHTML(st){
  if(!realSetupOn(st))return '';const s=realSeasonSummary(),wk=realStartWeek(s),yr=s.season||2026,m=realSetupMode(st);
  return `<div class="setrow"><span class="eyebrow">Season</span><span class="seg" id="realSeg">${[['0','New schedule'],['2',`Real ${yr} schedule`],['1',`Real ${yr} · ${wk}`]].map(([v,l])=>`<button data-v="${v}" aria-pressed="${m===+v}">${l}</button>`).join('')}</span></div>
    ${m===1?`<p class="note">${esc(realSeasonNote(s))}: the real schedule, with results, standings and polls through week ${s.through}. Your season picks up in ${wk} on the real remaining schedule, then title games, bowls and the Playoff.</p>`
      :m===2?`<p class="note">The real ${yr} schedule from its first week, nothing played yet: every real game on its real date and kickoff${(s.fmt|0)>=2?' (Week 0, Thursday and Friday nights, neutral sites, Army–Navy on its own Saturday)':''}, then title games, bowls and the Playoff. Later seasons follow the real scheduling rules.</p>`:''}`;
}
/* 0 a generated schedule, 1 the real season with its results so far, 2 the real schedule from its first week (the default) */
const realSetupMode=st=>st.real==null?2:st.real===true?1:+st.real||0;
function packSetupBind(st){
  document.querySelectorAll('#realSeg button').forEach(b=>b.onclick=()=>{st.real=+b.dataset.v;renderSetupKeep()});
  on('packImp',()=>openRosterImport(st.L,r=>{if(r&&r.saved&&st.league==='ncaa'){st.L=genNCAALeague();packAutoApply(st.L)}renderSetupKeep()},{setup:true}));
  document.querySelectorAll('#packOnSeg button').forEach(b=>b.onclick=()=>{KV.set(PACK_ON,b.dataset.v);st.L=genNCAALeague();if(b.dataset.v==='1')packAutoApply(st.L);renderSetupKeep()});
}

/* ---------- logos ---------- */
const LOGO_CACHE=new Map();
const logosOn=()=>!(typeof LG!=='undefined'&&LG&&LG.settings&&LG.settings.showLogos===false);
const logoURL=(t,dark)=>{if(!t)return '';const u=dark?(t.logoDark||t.logo):(t.logo||t.logoDark);return safeURL(u)||''};
/* the loaded Image for a team's logo, or null (not loaded yet, failed, none, or logos off). Never throws, never retries a failure. */
function teamLogo(t,dark){
  try{if(!logosOn())return null;const u=logoURL(t,dark);if(!u)return null;let e=LOGO_CACHE.get(u);
    if(!e){const img=new Image();e={img,bad:false};img.decoding='async';try{img.referrerPolicy='no-referrer'}catch(_){}img.onerror=()=>{e.bad=true};img.src=u;LOGO_CACHE.set(u,e)}
    return !e.bad&&e.img.complete&&e.img.naturalWidth>0?e.img:null}catch(err){return null}
}
const teamLogoURL=(t,dark)=>logosOn()?logoURL(t,dark):'';
function logoHTML(t,size,cls){const u=teamLogoURL(t,true);if(!u)return '';size=size||28;return `<img class="tlogo ${cls||''}" src="${esc(u)}" width="${size}" height="${size}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.style.display='none'">`}
/* a CORS-clean Image of a team's imported logo, for WebGL textures (the 3D field, video board, ribbon boards)
   → Promise<HTMLImageElement|null>. The iOS shell fetches it natively (messageHandlers.img {id,url} → window.__imgReply(id,
   dataURL or '')), so the CDN needs no CORS headers; a browser loads it with crossOrigin='anonymous' (no CORS header: the
   load fails and the 3D view keeps its plain look). One promise per URL: a failure is never retried in this session. */
const LOGO_TEX=new Map(),LOGO_REQ={};let logoReqN=0;
window.__imgReply=(id,d)=>{const f=LOGO_REQ[id];if(f){delete LOGO_REQ[id];f(typeof d==='string'?d:'')}};
const logoImgLoad=(src,cors)=>new Promise(res=>{const img=new Image();if(cors)img.crossOrigin='anonymous';img.decoding='async';
  img.onload=()=>{const ok=()=>res(img.naturalWidth>0?img:null);if(img.decode)img.decode().then(ok,ok);else ok()};img.onerror=()=>res(null);img.src=src});   /* decoded off the frame before it is drawn */
function logoNative(u){let h=null;try{h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.img}catch(e){h=null}if(!h)return null;
  return new Promise(res=>{const id=++logoReqN,tm=setTimeout(()=>{delete LOGO_REQ[id];res('')},30000);LOGO_REQ[id]=d=>{clearTimeout(tm);res(d)};
    try{h.postMessage({id,url:u})}catch(e){clearTimeout(tm);delete LOGO_REQ[id];res('')}}).then(d=>/^data:image\//.test(d)?logoImgLoad(d,false):null)}
function logoTexImage(t,dark){
  try{if(!logosOn())return Promise.resolve(null);const u=logoURL(t,dark);if(!u)return Promise.resolve(null);let p=LOGO_TEX.get(u);if(p)return p;
    p=/^data:/i.test(u)?logoImgLoad(u,false):(logoNative(u)||logoImgLoad(u,true));p=p.catch(()=>null);LOGO_TEX.set(u,p);return p}
  catch(e){return Promise.resolve(null)}
}
/* dynasties started before the pack was imported (or imported without "Apply to this dynasty now") still get the imported
   logos and venue names: each matched team (espnId / abbr / school, as packMatch) that has no logo gets logo + logoDark, and one
   still on its generated "<School> Stadium" (no stadium design, not renamed) gets the pack's stadium + capacity. Rosters, colours,
   coaches and everything else stay as they are. On load this runs once per dynasty (LG.settings.packMeta); installing a pack runs it again. */
function packFillMeta(L,pk){
  if(!L||L.kind!=='ncaa'||!pk||!Array.isArray(pk.teams))return 0;const {pairs}=packMatch(L,pk);let n=0;
  for(const [t,e] of pairs){let ch=0;const lg=safeURL(e.logo),ld=safeURL(e.logoDark);
    if(!t.logo&&!t.logoDark&&(lg||ld)){t.logo=lg||ld;t.logoDark=ld||lg;ch=1}
    if(e.stadium&&!t.std&&(!t.stadium||t.stadium===t.city+' Stadium')){const s=String(e.stadium).slice(0,40);if(s!==t.stadium){t.stadium=s;ch=1}const c=parseInt(e.capacity);if(c>=1000&&c<=200000)t.cap=c}
    if(ch)n++}
  if(L.settings)L.settings.packMeta=1;return n;
}
function packMetaOnLoad(L){
  if(!L||L.kind!=='ncaa'||!L.settings||L.settings.packMeta)return;
  const run=()=>{if(typeof LG==='undefined'||LG!==L||L.settings.packMeta||!packSavedOn())return 0;const pk=packLoadSaved();if(!pk)return 0;const n=packFillMeta(L,pk);if(n){try{saveNow()}catch(e){}}return n};
  /* unpacking the whole roster pack is a long task: after the hub is up, in an idle moment (08w hbIdle). A dynasty that
     gains nothing keeps the flag in memory and saves it with its next save */
  if(KV.ready(PACK_KEY)){if(typeof hbIdle==='function')hbIdle(run,1500);else run();return}
  KV.need([PACK_KEY]).then(()=>{if(run()&&S.phase==='hub'&&typeof showHub==='function'&&!document.querySelector('#modal:not([hidden])'))showHub(TAB)}).catch(e=>console.error(e));
}

/* ---------- real player photos (links only: nothing is downloaded or stored in the save) ----------
   Imported players carry their ESPN id as p.espnId (a digit string; rosterEnc saves it as a number), award snapshots as e.
   photoHTML always draws the generated avatar (team colours, silhouette, jersey number) and lays the lazy headshot over it:
   onload marks it .ok (the number moves to a corner chip), onerror removes the <img> so the avatar stays. No crossOrigin:
   the pictures are only ever shown in the page, never drawn on the canvas. */
const photosOn=()=>!(typeof LG!=='undefined'&&LG&&LG.settings&&LG.settings.showPhotos===false);
const espnIdOf=p=>{if(!p)return '';const v=p.espnId!=null&&p.espnId!==''?p.espnId:p.e,s=v==null?'':String(v);return /^[1-9]\d{0,11}$/.test(s)?s:''};
const playerPhoto=p=>{const id=photosOn()?espnIdOf(p):'';return id?`https://a.espncdn.com/i/headshots/college-football/players/full/${id}.png`:''};
const PPH_SIL='<svg class="pph-sil" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15" r="7.4"/><path d="M4.5 41C5 31.4 11.6 26 20 26s15 5.4 15.5 15z"/></svg>';
/* p: roster player (or {espnId|e, num}); t: the team for the colours; eager: skip loading="lazy" (cards that appear at once) */
function photoHTML(p,size,cls,t,eager){
  size=size||36;const c1=(t&&t.c1)||'#33415E',c2=(t&&t.c2)||'#9AA8C2',u=playerPhoto(p),n=p&&p.num!=null&&p.num!==''?String(p.num):'';
  return `<span class="pph ${cls||''}${n?'':' nn'}" style="--s:${size}px;--c1:${c1};--c2:${c2};--k:${inkOn(c1)}" aria-hidden="true"><i class="pph-c">${PPH_SIL}${u?`<img src="${u}" alt="" width="${size}" height="${size}"${eager?'':' loading="lazy"'} decoding="async" referrerpolicy="no-referrer" onload="(this.closest('.pph')||this).classList.add('ok')" onerror="this.remove()">`:''}</i>${n?`<i class="pph-n">${esc(n)}</i>`:''}</span>`;
}

/* ---------- settings (registered after the whole script has run: SETTINGS_EXTRA lives in 04-hub.js) ---------- */
Promise.resolve().then(()=>{
SETTINGS_EXTRA.push({card:'Rosters & data',label:'Rosters pack',button:'Import rosters & logos',id:'impRosters',note:'Load a roster pack (.json) from Files or paste one: real rosters, custom players and team logos.',onClick:()=>openRosterImport(LG,()=>{saveNow();showHub('settings')})});
SETTINGS_EXTRA.push({card:'Rosters & data',key:'showLogos',label:'Show imported logos',opts:[[1,'On'],[0,'Off']],def:1,bool:true});
SETTINGS_EXTRA.push({card:'Rosters & data',key:'showPhotos',label:'Show real player photos',opts:[[1,'On'],[0,'Off']],def:1,bool:true,note:'Imported players show their headshot when you are online (loaded from ESPN, never saved). Everyone else, and anyone without a photo, gets a team-colour avatar.'});
SETTINGS_EXTRA.push({card:'Rosters & data',key:'realStadiums',label:'Use real stadium designs',opts:[[1,'On'],[0,'Off']],def:1,bool:true,when:()=>LG.teams.some(t=>t.std)||stdSavedOn(),
  note:'Teams with an imported stadium design play in a drawn version of their real stadium (import a stadiums file above). Off: everyone gets the standard stadium.',after:()=>{STAD.key='';FLD.key=''}});
SETTINGS_EXTRA.push({card:'Rosters & data',label:'Your roster',button:'Export my roster (JSON)',id:'expRoster',onClick:()=>openRosterExport()});
SETTINGS_EXTRA.push({card:'Rosters & data',label:'Imported data',button:'Remove imported data',id:'rmPack',note:'New dynasties go back to generated rosters and the standard stadium; this dynasty keeps its players and drops the imported logos and stadium designs.',
  onClick:()=>{KV.set(PACK_KEY,null);KV.set(PACK_ON,null);KV.set(REAL_KEY,null);KV.set(STD_KEY,null);KV.set(STD_ON,null);stdModelsClear();if(typeof fsClear==='function')fsClear();for(const t of LG.teams){delete t.logo;delete t.logoDark;delete t.std}delete LG.pack;STAD.key='';FLD.key='';saveNow();showHub('settings');toast('Imported data removed')}});
});

/* ---------- v1 team packs (moved from 02-data.js) ---------- */
function applyTeamPack(L,pack,opts){
  if(packIsV2(pack))return applyRosterPack(L,pack,opts);
  const list=Array.isArray(pack)?pack:pack&&pack.teams;if(!Array.isArray(list)||!list.length)throw new Error('not a pack');
  if(!Array.isArray(pack)&&Array.isArray(pack.conferences))pack.conferences.forEach((n,i)=>{if(L.confs[i])L.confs[i].name=String(n).slice(0,22)});
  const hex=/^#[0-9a-f]{6}$/i;
  list.slice(0,L.teams.length).forEach((e,i)=>{const t=L.teams[i];if(!t||!e)return;
    if(e.school)t.city=String(e.school).slice(0,24);if(e.mascot)t.name=String(e.mascot).slice(0,18);if(e.abbr)t.abbr=String(e.abbr).toUpperCase().slice(0,5);
    if(hex.test(e.primary||''))t.c1=e.primary;if(hex.test(e.secondary||''))t.c2=e.secondary;if(e.stadium)t.stadium=String(e.stadium).slice(0,34);
    const lg=safeURL(e.logo);if(lg){t.logo=lg;t.logoDark=safeURL(e.logoDark)||lg}
    const pr=parseInt(e.prestige);if(pr>=1&&pr<=5&&pr!==t.prestige){t.prestige=pr;t.q=1.1+pr*.62;
      if(opts&&opts.regen&&t.id!==L.user){t.roster=[];for(const pos of POS_ORDER)for(let k=0;k<POS_COUNTS[pos];k++)t.roster.push(genPlayer(pos,qOf(t)));assignNumbers(t)}}
    if(Array.isArray(e.roster)&&e.roster.length)t.roster=rosterFromPack(e.roster,t);
    t.dco=null;});
  invalidate();if(L.phase==='regular'&&L.week===0){resetRecords(L);buildSchedule(L)}updateRankings(L);
}
/* Roster entries: {name, pos, num?, yr? ('FR'..'SR' or 1-4), ovr? (1-5 stars), spd?, str?, cat?, thr?, acc?, tkl?, end?}
   Missing ratings are generated around the player's overall; open spots are filled with walk-ons. */
function rosterFromPack(list,t){
  const out=[];
  for(const e of list.slice(0,ROSTER_CAP)){if(!e||!e.name)continue;const pos=packPos(e.pos);if(!pos)continue;
    const q=parseFloat(e.ovr);const p=genPlayer(pos,q>=1&&q<=5?q:qOf(t));const nm=String(e.name).trim().split(/\s+/);p.first=nm.shift().slice(0,16);p.last=(nm.join(' ')||'').slice(0,20);
    const yr=typeof e.yr==='string'?['FR','SO','JR','SR'].indexOf(e.yr.toUpperCase().replace(/^RS\s*/,''))+1:parseInt(e.yr);if(yr>=1&&yr<=4)p.yr=yr;if(/^RS/i.test(String(e.yr||'')))p.rs=true;
    const n=parseInt(e.num);if(n>=0&&n<=99)p.num=n;for(const k of ATTR_KEYS){const v=parseFloat(e[k]);if(v>=1&&v<=5)p[k]=r1(v)}out.push(p)}
  for(const pos of POS_ORDER){let have=out.filter(p=>p.pos===pos).length;while(have<POS_COUNTS[pos]){out.push(genPlayer(pos,qOf(t)-.5));have++}}
  assignNumbers({roster:out});return out;
}
