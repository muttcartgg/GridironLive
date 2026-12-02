/* =========================================================
   03c · Calendar, kickoff times, climate and rivalries (step 6A)
   Calendar: Week 1 is the Saturday before Labor Day, Rivalry Week the Saturday after Thanksgiving, Championship Week the
   Saturday after that and Army–Navy its own Saturday a week later. A dynasty on the pack's rules (L.rivalries) also has
   Week 0 (the Saturday before Week 1), open only to designated games (kickoff classics, a few early openers).
   Games carry d 'MM-DD' (local date), ko (kickoff, minutes after midnight ET; -1 time not set), tz (local hours from ET),
   slot (Noon / Afternoon / Primetime, from the local kickoff against sunset at that stadium: 08t-light), and the weather
   at kickoff: wx (Clear / Rain / Snow / Wind), tf (°F), wm (wind mph), pp (precipitation chance %), in (1 under a roof).
   Kickoff windows: noon, 3:30 and 7–8 PM ET (West Coast home games 12:30 / 4 / 7:30 local), Thursday and Friday nights,
   Black Friday in Rivalry Week, the MAC on Tuesday and Wednesday nights in November, Labor Day weekend openers.
   Climate: daily high and low by latitude, month, elevation and region (marine West Coast, desert Southwest, mountains,
   Plains, Gulf, Great Lakes snow belt, Hawaii, Europe), the hour of kickoff and a daily swing; precipitation and wind by
   region and month; snow when it is 33°F or colder at kickoff. Domes have no weather; a retractable roof closes for rain
   or cold. Locations come from the pack (team loc, schedule sites); a dynasty without them keeps the old random weather.
   Rivalries (pack "rivalries"): L.rivalries [{a,b,n name,tr trophy,ann annual,wk week,when,site}], games between a pair
   carry g.rv (the index); L.rivRec[k] keeps the series in this dynasty (wins, holder, streak, last meetings).
   ========================================================= */
const CAL_DAY=864e5,MON3=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],DOW3=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const calLaborSat=y=>{const d=new Date(Date.UTC(y,8,1)).getUTCDay();return Date.UTC(y,8,1+((1-d+7)%7)-2)};
const calThxSat=y=>{const d=new Date(Date.UTC(y,10,1)).getUTCDay();return Date.UTC(y,10,1+((4-d+7)%7)+23)};
/* {y, s0 Saturday (UTC ms) of week index 0, w0 1 when index 0 is Week 0, last the Saturday of Rivalry Week, n weeks} */
function calMake(y,w0){const s1=calLaborSat(y),last=calThxSat(y),n=Math.round((last-s1)/(7*CAL_DAY))+1;return {y,s0:s1-(w0?7*CAL_DAY:0),w0:w0?1:0,last,n:n+(w0?1:0)}}
function calOf(L){return L&&L.cal&&L.cal.y===L.season?L.cal:calMake(L&&L.season||2026,0)}
/* the Saturday of week index wi (post-season: Championship Week, then a week per round) */
function calSat(L,wi){const c=calOf(L),R=L.R||13;if(wi>=R)return c.last+(wi-R+1)*7*CAL_DAY;if(wi===R-1)return Math.max(c.last,c.s0+wi*7*CAL_DAY);return c.s0+wi*7*CAL_DAY}
const calWeekNo=(L,wi)=>wi+(calOf(L).w0?0:1);
const calMD=ms=>{const d=new Date(ms);return String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')};
/* the game's local date (UTC ms) */
function gDate(L,g,wi){if(g&&typeof g.d==='string'&&/^\d\d-\d\d$/.test(g.d)){const [m,d]=g.d.split('-').map(Number);return Date.UTC((L.season||2026)+(m<7?1:0),m-1,d)}return wi!=null?calSat(L,wi):null}
const dateStr=(ms,long)=>{if(ms==null)return '';const d=new Date(ms);return `${DOW3[d.getUTCDay()]}${long?',':''} ${MON3[d.getUTCMonth()]} ${d.getUTCDate()}`};
const koFmt=m=>{m=((m%1440)+1440)%1440;const h=Math.floor(m/60);return `${((h+11)%12)+1}:${String(m%60).padStart(2,'0')} ${h<12?'AM':'PM'}`};
const TZN={'0':'ET','-1':'CT','-2':'MT','-3':'PT','-5':'HT','-6':'HT'};
/* "7:30 PM ET" (local: "6:30 PM CT"); old games without ko keep their slot's window */
function koStr(g,local){if(!g)return '';if(g.ko==null)return ({Noon:'12:00 PM',Afternoon:'3:30 PM',Primetime:'7:30 PM'}[g.slot]||'3:30 PM')+' ET';if(g.ko<0)return 'Time TBA';
  if(local&&g.tz)return koFmt(g.ko+g.tz*60)+' '+(TZN[String(g.tz)]||'local');return koFmt(g.ko)+' ET'}
function gWhen(L,g,wi){const ms=gDate(L,g,wi);return dateStr(ms)+(g&&!g.post?' · '+koStr(g):'')}

/* ---------- time zones (US daylight time ends the first Sunday of November; Europe the last Sunday of October) ---------- */
const TZSTD={'America/New_York':-5,'America/Detroit':-5,'America/Indiana/Indianapolis':-5,'America/Kentucky/Louisville':-5,'America/Chicago':-6,'America/Denver':-7,'America/Boise':-7,'America/Phoenix':-7,'America/Los_Angeles':-8,'Pacific/Honolulu':-10,'Europe/Dublin':0,'Europe/London':0};
function tzUTC(tz,ms){const s=TZSTD[tz],std=s!=null?s:-5;if(tz==='America/Phoenix'||tz==='Pacific/Honolulu')return std;const y=new Date(ms).getUTCFullYear();
  if(/^Europe/.test(tz)){const o=Date.UTC(y,9,31);return ms<o-new Date(o).getUTCDay()*CAL_DAY?std+1:std}
  const n1=Date.UTC(y,10,1);return ms<n1+((7-new Date(n1).getUTCDay())%7)*CAL_DAY?std+1:std}
const tzET=(tz,ms)=>tzUTC(tz,ms)-tzUTC('America/New_York',ms);
/* local clock minutes of sunset */
function sunsetAt(lat,lon,tz,ms){const y=new Date(ms).getUTCFullYear(),N=(ms-Date.UTC(y,0,1))/CAL_DAY+1,dec=23.44*Math.sin(2*Math.PI*(284+N)/365)*Math.PI/180;
  const w=Math.acos(clamp(-Math.tan(lat*Math.PI/180)*Math.tan(dec),-1,1))*180/Math.PI;return 720+(tzUTC(tz,ms)*15-lon)*4+w*4+4}

/* ---------- where a game is played: [lat, lon, elevation ft, tz, roof] or null ---------- */
const locOK=a=>Array.isArray(a)&&a.length>=4&&Number.isFinite(+a[0])&&Number.isFinite(+a[1]);
function gLoc(L,g){if(g&&locOK(g.sl))return g.sl;const H=L.teams[g.h];if(g.neutral&&!g.sl)return null;return H&&locOK(H.loc)?H.loc:null}

/* ---------- climate ---------- */
const CLM={A:[94,90,82,71,64,63],B:[.87,1.2,1.6,2.05,2.4,2.67],MA:[84,83,78,72,67,67],MB:[.8,.9,1.15,1.5,1.5,1.5],DS:[15,14,12,11,10,10],HI:[88,88,87,84,81,80],EU:[67,62,56,50,46,45]};
const clmAt=(arr,f)=>{const i=Math.min(arr.length-2,Math.floor(f));return arr[i]+(arr[i+1]-arr[i])*(f-i)};
function clmRegion(lat,lon,el){
  if(lon>-30)return 'eu';if(lon<-150)return 'hi';
  if((lat>=36.5&&lon<=-121.5)||(lat<36.5&&lat>=32&&lon<=-116.9))return lat>42?'pnw':lat>=36.5?'nca':'sca';
  if(lon>-118&&lon<-103.5&&lat<37.5)return 'des';if(el>=4000)return 'mtn';
  if(lon>=-104&&lon<-96.5)return 'pla';if(lat<31.5)return 'gulf';if(lat>41&&lon>-88&&lon<-75)return 'lake';return 'east'}
const CLM_PR={hi:[.15,.15,.15,.18,.2,.2],eu:[.3,.3,.33,.38,.4,.4],pnw:[.05,.1,.25,.45,.5,.5],nca:[.01,.03,.08,.18,.25,.28],sca:[.01,.02,.04,.07,.12,.15],des:[.12,.07,.05,.05,.08,.08],
  mtn:[.12,.1,.1,.12,.12,.12],pla:[.13,.12,.1,.08,.08,.08],gulf:[.25,.2,.12,.12,.15,.15],lake:[.14,.15,.17,.24,.3,.32],east:[.15,.13,.12,.15,.17,.18]};
const CLM_WIND={hi:12,eu:12,pnw:8,nca:9,sca:7,des:7,mtn:11,pla:13,gulf:8,lake:12,east:8};
/* normals for a place and date: {hi, lo, pr chance of rain or snow during a game, wind mean mph, rg region} */
function climate(lat,lon,el,ms){
  const d=new Date(ms),doy=(ms-Date.UTC(d.getUTCFullYear(),0,1))/CAL_DAY,f=clamp((doy<120?doy+365:doy)-227,0,152.5)/30.5,rg=clmRegion(lat,lon,el||0),m=Math.min(5,Math.round(f));
  let hi;if(rg==='eu')hi=clmAt(CLM.EU,f);else if(rg==='hi')hi=clmAt(CLM.HI,f);else if(rg==='pnw'||rg==='nca'||rg==='sca')hi=clmAt(CLM.MA,f)-clmAt(CLM.MB,f)*(lat-34);
  else{hi=clmAt(CLM.A,f)-clmAt(CLM.B,f)*(lat-30);if(rg==='des')hi+=clmAt(CLM.DS,f)}
  hi-=1.5*Math.max(0,(el||0)-1000)/1000;
  const rng=rg==='des'||rg==='mtn'?27:rg==='pla'?22:rg==='pnw'||rg==='nca'||rg==='sca'?14:rg==='hi'||rg==='eu'?11:19-f;
  let wind=CLM_WIND[rg];if(rg==='mtn'&&el>6000)wind+=4;
  return {hi,lo:hi-rng,pr:clmAt(CLM_PR[rg],f),wind,rg}}
const CLM_HR=[[0,.3],[6,0],[9,.35],[12,.8],[15,1],[16.5,.97],[18,.8],[19.5,.62],[21,.48],[23,.35],[24,.3]];
const clmHour=h=>{h=((h%24)+24)%24;for(let i=1;i<CLM_HR.length;i++)if(h<=CLM_HR[i][0]){const [x0,y0]=CLM_HR[i-1],[x1,y1]=CLM_HR[i];return y0+(y1-y0)*(h-x0)/(x1-x0)}return .3};
const clmGauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
/* the weather at kickoff for a game whose date and kickoff are set (g.d, g.ko, g.tz) */
function gameWx(L,g,wi){
  const loc=gLoc(L,g);if(!loc){if(!g.wx)g.wx=weatherFor(Math.min(wi||0,12));return g}
  const [lat,lon,el,,roof]=loc,ms=gDate(L,g,wi),c=climate(+lat,+lon,+el||0,ms);
  const kl=(g.ko!=null&&g.ko>=0?g.ko:930)+(g.tz||0)*60,t=c.lo+(c.hi-c.lo)*clmHour(kl/60)+clamp(clmGauss()*5.5,-10,10);   /* a day's swing: within 10°F of normal */
  const wet=Math.random()<c.pr,snow=wet&&(t<=33||(t<=35&&Math.random()<.4)),mph=Math.max(0,c.wind+clmGauss()*4.5);
  const inside=roof==='dome'||(roof==='retractable'&&(wet||t<48||t>90));
  if(inside)Object.assign(g,{wx:'Clear',tf:72,wm:0,pp:0,in:1});
  else{delete g.in;const tf=Math.round(snow?Math.min(t,33):t),wx=wet?(snow?'Snow':'Rain'):mph>=17?'Wind':'Clear';
    Object.assign(g,{wx,tf,wm:Math.round(wx==='Wind'?Math.max(mph,17):Math.min(mph,16)),pp:wet?Math.round(60+Math.random()*35):Math.round(c.pr*100*.6)})}
  return g}

/* ---------- kickoff times ---------- */
const P4N=['SEC','Big Ten','Big 12','ACC'];
/* sets g.d (unless the real date is known), g.ko (unless known), g.tz and g.slot; then the weather */
function gameKick(L,g,wi){
  const loc=gLoc(L,g),tz=loc?loc[3]:'America/New_York',sat=calSat(L,wi),H=L.teams[g.h],A=L.teams[g.a],cf=L.confs[H.conf]||{},R=L.R||13;
  const lg=H.conf===A.conf&&!g.nc&&!cf.ind,fcs=isFCS(H),p4=P4N.includes(cf.name)||(typeof isND==='function'&&isND(L,H)),wk1=wi===(calOf(L).w0?1:0);
  if(!(typeof g.d==='string'&&/^\d\d-\d\d$/.test(g.d))){let dw=0;const r=Math.random(),nov=new Date(sat).getUTCMonth()===10;
    if((cf.name==='MAC'||cf.name==='Mid-American')&&lg&&nov&&wi<R-1&&r<.75)dw=r<.4?-4:-3;            /* MACtion */
    else if(wi===R-1&&!fcs&&r<.12)dw=-1;                                             /* Black Friday */
    else if(wk1&&!fcs){if(r<.09)dw=-2;else if(r<.15)dw=-1;else if(r<.17)dw=1;else if(r<.18)dw=2}   /* Labor Day weekend */
    else if(!fcs&&r<.035)dw=-2;else if(!fcs&&r<.085)dw=-1;
    g.d=calMD(sat+dw*CAL_DAY)}
  const ms=gDate(L,g,wi),dow=new Date(ms).getUTCDay(),off=tzET(tz,ms);g.tz=off;
  if(g.ko==null||g.ko<0){const loc0=(local)=>local-off*60;let ko;
    if(off<=-4)ko=loc0(pick([1080,1140,1140,1170]));                                  /* Hawaii: evening local */
    else if(dow!==6&&dow!==0)ko=off<=-2?loc0(pick([1140,1170])):pick([1140,1170,1170,1200,1200]);   /* weeknights */
    else if(off<=-2){const w=pick(fcs?[780,840,900,1080]:[750,750,780,960,1050,1110,1170,1170]);ko=loc0(w)}   /* West: 12:30 / 4 / 7:30 local */
    else{const r=Math.random();ko=fcs?(r<.3?720:r<.75?(off===-1?840:900):1080+(off===-1?60:0)):r<(p4?.3:.24)?720:r<(p4?.62:.5)?930:pick([1140,1170,1170,1200,1215])}
    g.ko=ko}
  const kl=g.ko+off*60,ss=loc?sunsetAt(+loc[0],+loc[1],tz,ms):1110;
  g.slot=kl+215<=ss-10?'Noon':kl>=ss-55?'Primetime':'Afternoon';
  return gameWx(L,g,wi)}
/* every regular-season game of the season: date, kickoff, weather (games already played keep theirs) */
function calSeason(L){L.weeks.forEach((w,wi)=>{if(w.kind!=='reg')return;w.date=calMD(calSat(L,wi));for(const g of w.games)if(g.hs==null)try{gameKick(L,g,wi)}catch(e){console.error(e)}})}
function calLate(L,games){const ms=calThxSat(L.season||2026)+14*CAL_DAY,R=L.R||13;for(const g of games){g.d=calMD(ms);try{gameKick(L,g,R+1)}catch(e){}}return games}

/* ---------- rivalries ---------- */
function rivKey(a,b){return a<b?a+'-'+b:b+'-'+a}
function rivIdx(L){if(!Array.isArray(L.rivalries))return null;if(L._rivIx&&L._rivIx.n===L.rivalries.length)return L._rivIx.m;
  const m=new Map();L.rivalries.forEach((r,k)=>{if(!m.has(rivKey(r.a,r.b)))m.set(rivKey(r.a,r.b),k)});Object.defineProperty(L,'_rivIx',{value:{n:L.rivalries.length,m},enumerable:false,configurable:true,writable:true});return m}
function rivFor(L,a,b){const m=rivIdx(L);if(!m)return -1;const k=m.get(rivKey(a,b));return k==null?-1:k}
const rivOf=(L,g)=>g&&g.rv!=null&&Array.isArray(L.rivalries)?L.rivalries[g.rv]||null:null;
function rivTag(L,g){const k=g.post?-1:rivFor(L,g.h,g.a);if(k>=0){g.rv=k;const r=L.rivalries[k];if(!g.tag||g.tag===g.rvTag)g.tag=r.n}else delete g.rv;return g}
/* the pack's rivalries on a league (by the pack's team matching), its sites and protected conference opponents; each school's
   Thanksgiving-weekend rivalry becomes its designated rival (t.rival / t.trophy: Rivalry Week in the old scheduler) */
function rivApplyPack(L,pk){
  const list=pk&&Array.isArray(pk.rivalries)?pk.rivalries:null;if(!L||L.kind!=='ncaa'||!list||!list.length)return 0;
  const ids={};try{for(const [t,e] of packMatch(L,pk).pairs)if(e.abbr)ids[String(e.abbr).toUpperCase()]=t.id}catch(e){}
  const tid=k=>{const v=ids[String(k||'').toUpperCase()];if(v!=null)return v;const t=typeof packTeamFor==='function'?packTeamFor(L,k):null;return t?t.id:null};
  const S=pk.schedule||{},sites=Array.isArray(S.sites)?S.sites:[],out=[];
  for(const r of list){if(!r||typeof r!=='object')continue;const a=tid(r.a),b=tid(r.b);if(a==null||b==null||a===b)continue;
    const e={a,b,n:String(r.name||'Rivalry').slice(0,48),tr:r.trophy?String(r.trophy).slice(0,48):'',ann:!!r.annual,wk:Number.isFinite(r.week)?r.week:null,when:['w','last','late','any'].includes(r.when)?r.when:'any'};
    const s=Number.isFinite(r.site)?sites[r.site]:null;if(Array.isArray(s)&&s.length>=7){e.site=`${String(s[0]).slice(0,40)}, ${String(s[1]).slice(0,30)}`;e.sl=[+s[2],+s[3],+s[4]||0,String(s[5]),String(s[6])]}
    out.push(e)}
  L.rivalries=out;L.rivRec=L.rivRec||{};delete L._rivIx;
  L.sites=sites.filter(s=>Array.isArray(s)&&s.length>=7).slice(0,40).map(s=>[String(s[0]).slice(0,40),String(s[1]).slice(0,30),+s[2],+s[3],+s[4]||0,String(s[5]),String(s[6])]);
  L.protect=(S.rules&&Array.isArray(S.rules.protected)?S.rules.protected:[]).map(p=>Array.isArray(p)?[tid(p[0]),tid(p[1])]:[null,null]).filter(([x,y])=>x!=null&&y!=null&&x!==y);
  const inPk=new Set();for(const r of out){inPk.add(r.a);inPk.add(r.b)}
  for(const t of L.teams)if(inPk.has(t.id)||(t.rival!=null&&inPk.has(t.rival))){t.rival=null;t.trophy=null;t.holder=null}
  for(const r of out){if(r.when!=='last'||!r.ann)continue;const x=L.teams[r.a],y=L.teams[r.b];if(x.rival!=null||y.rival!=null)continue;x.rival=y.id;y.rival=x.id;x.trophy=y.trophy=r.tr||r.n;x.holder=y.holder=null}
  return out.length}
/* series results in this dynasty for the rivalry games of a finished week */
function rivRecord(L,games){
  if(!Array.isArray(L.rivalries))return;L.rivRec=L.rivRec||{};
  for(const g of games){const r=rivOf(L,g);if(!r||g.hs==null||g.as==null||g.hs===g.as||g._rvDone===L.season)continue;g._rvDone=L.season;
    const w=g.hs>g.as?g.h:g.a,ws=Math.max(g.hs,g.as),ls=Math.min(g.hs,g.as),R=L.rivRec[g.rv]||(L.rivRec[g.rv]={w:{},h:null,s:0,m:[]});
    R.w[w]=(R.w[w]||0)+1;R.s=R.m.length&&R.m[R.m.length-1][1]===w?R.s+1:1;R.h=w;R.m.push([L.season,w,ws,ls]);if(R.m.length>12)R.m.shift()}}
/* "Iowa leads 3–1 in this dynasty" */
function rivSeries(L,k){const r=L.rivalries&&L.rivalries[k],R=L.rivRec&&L.rivRec[k];if(!r)return '';if(!R||!R.m.length)return 'First meeting in this dynasty';
  const a=R.w[r.a]||0,b=R.w[r.b]||0,A=L.teams[r.a],B=L.teams[r.b];return a===b?`Series tied ${a}–${b} in this dynasty`:`${(a>b?A:B).city} leads ${Math.max(a,b)}–${Math.min(a,b)} in this dynasty`}
function rivHolder(L,k){const R=L.rivRec&&L.rivRec[k];return R&&R.h!=null?L.teams[R.h]:null}
/* postseason games on a campus (title games hosted by the top seed, Playoff first round, FCS playoffs) or at a known site
   (the pack's sites: a title game in Charlotte or Atlanta) get their date, kickoff and the weather there */
if(typeof buildPost==='function'){const _bp0=buildPost;buildPost=function(L){const r=_bp0.apply(this,arguments);
  try{const w=L.weeks[L.week];if(w&&w.kind!=='reg')for(const g of w.games){if(g.hs!=null||g.ko!=null)continue;
    if(g.neutral&&g.site&&!g.sl&&Array.isArray(L.sites)){const s=L.sites.find(x=>String(g.site).startsWith(x[0]));if(s)g.sl=[s[2],s[3],s[4],s[5],s[6]];else continue}
    else if(g.neutral&&!g.sl)continue;
    const m=/^(\w{3}) (\d+)/.exec(g.date||'');if(g.ccg)g.d=calMD(calSat(L,L.week));else if(m&&MON3.includes(m[1]))g.d=String(MON3.indexOf(m[1])+1).padStart(2,'0')+'-'+m[2].padStart(2,'0');
    if(!g.post&&!g.d)continue;gameKick(L,g,L.week)}}catch(e){console.error(e)}return r}}
/* the finished week's rivalry results; a user with a second game this week (Army–Navy after a title game) plays it before the week ends */
if(typeof finishWeek==='function'){const _fw0=finishWeek;finishWeek=function(L){
  const w=L&&L.weeks&&L.weeks[L.week],gs=w?w.games.slice():[];
  if(w&&L.user!=null&&L.phase==='regular'){const mine=gs.filter(g=>g.h===L.user||g.a===L.user);if(mine.some(g=>g.hs!=null)&&mine.some(g=>g.hs==null&&!g.pre))return}
  const r=_fw0.apply(this,arguments);try{rivRecord(L,gs)}catch(e){console.error(e)}return r}}
