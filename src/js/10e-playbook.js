/* =========================================================
   10e · Playbook: the Team › Playbook screen, the custom play creator and practice mode
   Custom plays live in LG.myPlays (compact, max PB_MAX) and are appended into PLAYBOOK with custom:true:
     {i,n,f,c:'p'|'r',a:{X:'slant'|'block'|{w:[[fwd,in],...],stop}|{chip:'flat'}},pa,sc:'R',bt:±1,g:{k,c,d,rp}}
   ids: a play's id is its index in PLAYBOOK (call sheets and the Adjust menu look plays up with PLAYBOOK[id]).
   Stock plays keep 0..PB_STOCK-1 forever; custom plays follow in creation order and carry p.ck, the permanent key
   kept in the save (persistent references should use ck: deleting a custom play shifts the ids after it).
   Drawn routes are registered as hidden (non-enumerable) ROUTES keys '~c<key><slot>' (and their read depth in RDC),
   so setRoute, the read progression, motion, hot routes and playSVG take them by name like any library route.
   Practice (S.practice): the real engine, your offense against a scout defense; 05 toPresnap/applyResult hand
   over to prPresnap/prAfter, so no clock, no stats folded, no snapshot, no save.
   ========================================================= */
const PB_STOCK=PLAYBOOK.length,PB_MAX=40,PB_ELIG=['X','H','Y','Z','R'];
const PBS={L:null,arr:null,n:-1,sig:''};
const pbRoles=f=>({QB:'QB',R:'RB',X:'WR',Z:'WR',H:'WR',Y:'TE',...((FORMS[f]||{}).roles||{})});
const pbHide=(o,k,v)=>Object.defineProperty(o,k,{value:v,configurable:true,writable:true,enumerable:false});
/* run families the creator builds from (the stock plays' own run objects) */
const RUN_K={iz:{n:'Inside Zone',gap:1.6,v:'l'},oz:{n:'Outside Zone',gap:5.5,v:'l'},pw:{n:'Power',gap:3.3,pull:1,lead:1,v:'h'},ct:{n:'Counter',gap:3.3,counter:true,pull:1,v:'lh'},
  ts:{n:'Toss',gap:8,toss:true,v:'l'},dr:{n:'Draw',gap:1.4,delay:.6,v:'bl'},qk:{n:'QB Keep',gap:2.4,pull:1,lead:1,v:'hl'},jet:{n:'Jet Sweep',gap:11,jet:true,v:'mb',nodir:1},ro:{n:'Read Option',gap:1.6,read:true,v:'ml'}};
const RUN_RPO=new Set(['iz','oz','pw','ct']);
/* what each library route is, for the beats-letters and the side count */
const PB_LIB={go:'vert',seam:'vert',fade:'fade',post:'post',skinny:'post',glance:'post',corner:'corner',flag:'corner',sail:'corner',postcorner:'corner',outup:'vert',wheel:'vert',pop:'vert',
  dig:'dig',cross:'dig',deepcross:'dig',shallow:'shallow',drag:'shallow',angle:'shallow',slant:'slant',out:'out',qout:'out',deepout:'deepout',whip:'out',comeback:'curl',curl:'curl',sit:'curl',
  hitch:'hitch',stick:'hitch',spot:'hitch',snag:'hitch',flat:'flat',arrow:'flat',swing:'flat',check:'flat',leak:'corner',bubble:'screen',screen:'screen',tunnel:'screen',slip:'screen',mscreen:'screen',tescreen:'screen',dblback:'screen'};
const PB_RNAME={go:'Go',seam:'Seam',fade:'Fade',post:'Post',skinny:'Skinny post',glance:'Glance',corner:'Corner',flag:'Flag',sail:'Sail',postcorner:'Post-corner',outup:'Out & up',wheel:'Wheel',pop:'Pop',
  dig:'Dig',cross:'Cross',deepcross:'Deep cross',shallow:'Shallow',drag:'Drag',angle:'Angle',slant:'Slant',out:'Out',qout:'Quick out',deepout:'Deep out',whip:'Whip',comeback:'Comeback',curl:'Curl',sit:'Sit',
  hitch:'Hitch',stick:'Stick',spot:'Spot',snag:'Snag',flat:'Flat',arrow:'Arrow',swing:'Swing',check:'Check',leak:'Leak',bubble:'Bubble',screen:'Screen',tunnel:'Tunnel',slip:'Slip screen',mscreen:'Middle screen',tescreen:'TE screen',dblback:'Lateral'};
const PB_CHIPR=['flat','check','arrow','swing','wheel','seam','drag','leak','angle'];
const PB_BEATS={m:'Man',3:'Cover 3',2:'Cover 2',4:'Quarters',b:'Blitz',l:'Light box',h:'Short yardage'};
const pbInD=y=>Math.abs(y)<.6?-1:y<0?1:-1;   /* the engine's inward sign with flip 1 (05 formSetup) */

function pbCarriers(k,f){const r=pbRoles(f),F=FORMS[f];if(!F||!RUN_K[k])return [];
  if(k==='qk')return r.QB==='QB'?['QB']:[];
  if(k==='jet')return ['H','Z','X','R'].filter(x=>r[x]==='WR');
  const backs=['R','H','Y','QB'].filter(x=>r[x]==='RB');
  if(k==='ro')return r.QB==='QB'&&F.QB[0]<=-3.5?backs.filter(x=>x!=='QB'):[];
  return backs}
function pbRouteDef(a){
  if(a&&a.chip){const lib=ROUTES[a.chip];if(!lib||a.chip[0]==='~')return null;return {w:lib.w,stop:!!lib.stop,chip:1,n:a.chip}}
  if(!a||!Array.isArray(a.w)||!a.w.length)return null;
  return {w:a.w.slice(0,4).map(q=>[clamp(Math.round(+q[0]||0),-8,40),clamp(Math.round(+q[1]||0),-50,50)]),stop:!!a.stop}}
/* a drawn route's shape class (direction of the last leg, depth) */
function pbGeo(rt){
  const w=rt.w,z=w[w.length-1],a=w.length>1?w[w.length-2]:[0,0],df=z[0]-a[0],di=z[1]-a[1],M=Math.max(0,...w.map(q=>q[0])),D=z[0];
  if(M<=1.2)return 'screen';
  if(rt.stop||df<-.5)return D<=7?'hitch':'curl';
  const ang=Math.atan2(Math.abs(di),Math.max(.01,df))*180/Math.PI;
  if(ang<25)return Math.abs(di)<1.5?'vert':di>0?'post':D>=14?'fade':'corner';
  if(ang<60)return di>0?(D>=14?'post':'slant'):(D>=12?'corner':D<=4?'flat':'out');
  return di>0?(D<=6?'shallow':'dig'):(D<=4?'flat':D<=12?'out':'deepout')}
const pbClass=(nm,rt)=>nm&&nm[0]!=='~'&&PB_LIB[nm]?PB_LIB[nm]:rt.n?PB_LIB[rt.n]||'flat':pbGeo(rt);
const PB_RDC={screen:0,flat:0,hitch:1,shallow:1,slant:1,out:2,dig:2,curl:2,deepout:3,corner:3,post:3,vert:4,fade:4};
function pbRdc(def){if(def.n){const c=typeof RDC!=='undefined'&&RDC[def.n]!=null?RDC[def.n]:1;return c+.5}return PB_RDC[pbGeo(def)]}

function pbRunObj(m){const g=m.g||{},K=RUN_K[g.k];if(!K)return null;const cs=pbCarriers(g.k,m.f);if(!cs.length)return null;
  const c=cs.includes(g.c)?g.c:cs[0],d=g.d<0?-1:1,r=pbRoles(m.f),o={carrier:c,gap:K.nodir?-K.gap:+(K.gap*d).toFixed(1)};
  for(const f of ['pull','counter','toss','delay','jet','read'])if(K[f]!=null)o[f]=K[f];
  if(K.lead){const ld=g.k==='qk'?(r.R==='RB'?'R':null):['H','Y'].find(x=>x!==c&&x!==g.rp&&(r[x]==='RB'||x==='H'&&r[x]==='TE'));if(ld)o.lead=ld}
  return o}
/* compact entry → PLAYBOOK play */
function pbBuild(m){
  if(!m||!FORMS[m.f])return null;const run=m.c==='r',g=m.g||{};
  const p={name:String(m.n||'My Play').slice(0,24),cat:run?'run':'pass',form:m.f,r:{},custom:true,ck:m.i,rk:[]};
  for(const k of PB_ELIG){const a=m.a&&m.a[k];if(a==null)continue;
    if(run&&!(g.rp===k&&RUN_RPO.has(g.k)))continue;   // runs: everyone blocks but the RPO receiver
    if(a==='block'){p.r[k]='block';continue}
    if(typeof a==='string'){if(ROUTES[a]&&a[0]!=='~')p.r[k]=a;continue}
    const def=pbRouteDef(a);if(!def)continue;const key='~c'+m.i+k;
    pbHide(ROUTES,key,def);if(typeof RDC!=='undefined')pbHide(RDC,key,pbRdc(def));p.r[k]=key;p.rk.push(key)}
  if(!run){if(m.pa)p.pa=true;if(m.sc&&p.r[m.sc]&&p.r[m.sc]!=='block')p.screen=m.sc;if(m.bt&&!p.screen)p.boot=m.bt>0?1:-1}
  else{const o=pbRunObj(m);if(!o)return null;if(g.rp&&RUN_RPO.has(g.k)&&p.r[g.rp]&&p.r[g.rp]!=='block'&&g.rp!==o.carrier)o.rpo=[g.rp];p.run=o}
  pbDerive(p,m);return p}
/* cat/tab, deep/side, quick, two-minute and the beats-letters, from the routes (05b "derived" + rateCall) */
function pbDerive(p,m){
  p.tab=tabOf(p);let dp=0;const cls={};
  for(const k in p.r){const nm=p.r[k],rt=ROUTES[nm];if(!rt)continue;const mx=Math.max(...rt.w.map(w=>w[0]));dp=Math.max(dp,rt.stop?mx:Math.max(mx,22));const c=pbClass(nm,rt);cls[c]=(cls[c]||0)+1}
  const c=k=>cls[k]||0,vert=c('vert')+c('fade')+c('post'),L={m:0,3:0,2:0,4:0,b:0,l:0,h:0};
  p.depth=dp;p.side=c('out')+c('deepout')+c('corner')+c('fade')+c('flat');p.quick=p.cat==='pass'&&dp<=8&&!p.pa;
  if(p.cat==='pass'){
    if(c('shallow')&&(c('dig')||c('shallow')>=2))L.m+=2;if(c('slant')>=2){L.m+=2;L.b+=1}if(c('fade')>=2||c('vert')&&c('fade'))L.m+=1;if(c('dig')&&c('post')){L.m+=1;L[3]+=1}
    if(vert>=3)L[3]+=2;if(c('curl')&&c('flat'))L[3]+=2;if(c('flat')&&(c('out')+c('corner')+c('deepout'))&&vert)L[3]+=2;if(c('hitch')&&vert>=2)L[3]+=1;if(c('deepout')+c('curl')>=2)L[3]+=1;
    if(c('hitch')&&c('corner'))L[2]+=2;if(c('corner')>=2)L[2]+=1;if(c('slant')&&c('flat')){L[2]+=1;L.b+=1}if(c('vert')>=2&&c('post'))L[2]+=1;
    if(c('dig')&&(c('vert')||c('post')))L[4]+=2;if(c('corner')&&c('post'))L[4]+=2;
    if(c('slant')){L.m+=1;L.b+=1}if(c('post'))L[2]+=1;if(c('corner'))L[2]+=1;if(c('dig'))L[4]+=1;if(c('curl'))L[3]+=1;if(c('shallow')||c('fade'))L.m+=1;if(vert>=2)L[3]+=1;
    if(p.quick||p.screen)L.b+=2;if(p.pa)L[3]+=1;
    if(c('out')+c('deepout')+c('corner')>=2&&!p.pa&&!p.screen)p.two=1}
  else{const K=RUN_K[(m&&m.g||{}).k]||{v:'l'};for(const ch of K.v)L[ch]+=2;const rp=p.run.rpo&&p.r[p.run.rpo[0]];if(rp){const q=pbClass(rp,ROUTES[rp]||{w:[[1,0]]});if(/vert|post|slant|dig/.test(q))L[3]+=2;else L.b+=1}}
  p.v=Object.keys(L).filter(k=>L[k]>=2).sort((a,b)=>L[b]-L[a]).slice(0,3).join('')||Object.keys(L).filter(k=>L[k]>=1).sort((a,b)=>L[b]-L[a]).slice(0,2).join('');
  const g=m&&m.g||{};p.tag=p.cat==='run'?(RUN_K[g.k]||{n:'Run'}).n+(p.run.rpo?' · RPO':''):p.screen?'Screen':p.boot?'Rollout':p.pa?'Play-action':p.quick?'Quick game':p.depth>=20?'Shot play':'Dropback';
  if(m&&m.c==='r'&&g.k==='qk')p.v=p.v||'hl'}

/* the custom block of PLAYBOOK follows the loaded dynasty (cheap check; force after an edit) */
function pbSync(force){
  const L=typeof LG!=='undefined'?LG:null,arr=L&&Array.isArray(L.myPlays)?L.myPlays:null;
  if(!force&&PBS.L===L&&PBS.arr===arr&&PBS.n===(arr?arr.length:-1))return;
  for(const p of PLAYBOOK.splice(PB_STOCK))for(const k of p.rk||[]){delete ROUTES[k];if(typeof RDC!=='undefined')delete RDC[k]}
  PBS.L=L;PBS.arr=arr;PBS.n=arr?arr.length:-1;if(!arr)return;
  for(const m of arr){try{const p=pbBuild(m);if(p){p.id=PLAYBOOK.length;PLAYBOOK.push(p)}}catch(e){console.warn('custom play',e)}}
}
const pbUnreg=p=>{for(const k of p.rk||[]){delete ROUTES[k];if(typeof RDC!=='undefined')delete RDC[k]}};
function pbMine(){pbSync();return PLAYBOOK.filter(p=>p.custom)}
const pbByKey=k=>{pbSync();return PLAYBOOK.find(p=>p.custom&&p.ck===k)||null};
/* stock (or custom) play → an editable compact draft */
function pbToDraft(p){
  const m={n:p.name,f:p.form,c:p.cat==='run'?'r':'p',a:{}};
  if(p.custom){const src=(LG.myPlays||[]).find(x=>x.i===p.ck);if(src)return JSON.parse(JSON.stringify(src))}
  for(const k of PB_ELIG){const r=p.r&&p.r[k];if(!r)continue;m.a[k]=r==='block'?'block':r[0]==='~'?{w:ROUTES[r].w.map(q=>q.slice()),...(ROUTES[r].stop?{stop:1}:{})}:r}
  if(m.c==='p'){if(p.pa)m.pa=1;if(p.screen)m.sc=p.screen;if(p.boot)m.bt=p.boot}
  else{const r=p.run,k=r.read||r.triple||r.option||r.midline?'ro':r.jet||r.reverse?'jet':r.toss?'ts':r.delay?'dr':r.counter?'ct':r.carrier==='QB'?'qk':Math.abs(r.gap)>=5?'oz':r.pull||r.lead?'pw':'iz';
    m.g={k,c:r.carrier,d:r.gap<0?-1:1};if(r.rpo)m.g.rp=r.rpo[0];if(!pbCarriers(k,m.f).length)m.g.k='iz'}
  return m}
function pbUniq(n,skip){n=String(n||'My Play').trim().slice(0,24)||'My Play';const has=x=>PLAYBOOK.some(p=>p.name.toLowerCase()===x.toLowerCase()&&!(skip!=null&&p.custom&&p.ck===skip));
  if(!has(n))return n;for(let i=2;i<99;i++){const t=(n.slice(0,21)+' '+i);if(!has(t))return t}return n}
/* validation: a pass play needs a route; drawn routes stay in bounds and under the length cap */
const PB_LEN=60;
function pbRouteErr(m,k,a){const F=FORMS[m.f];if(!F||!a||!a.w)return '';const [x0,y0]=F[k],inD=pbInD(y0);let px=x0,py=y0,len=0;
  for(const [f,i] of a.w){const x=x0+f,y=y0+i*inD;if(x<-8||x>40||Math.abs(y)>25.5)return `${k}: a point is out of bounds`;len+=hyp(x-px,y-py);px=x;py=y}
  return len>PB_LEN?`${k}: route is ${Math.round(len)} yd (max ${PB_LEN})`:''}
function pbValidate(m){const e=[];if(!FORMS[m.f])e.push('Pick a formation');
  if(m.c==='p'){if(!PB_ELIG.some(k=>m.a[k]&&m.a[k]!=='block'))e.push('A pass play needs at least one route');if(m.sc&&(!m.a[m.sc]||m.a[m.sc]==='block'))e.push('The screen target needs a route')}
  else{const g=m.g||{};if(!RUN_K[g.k])e.push('Pick a run concept');else if(!pbCarriers(g.k,m.f).length)e.push(`${RUN_K[g.k].n} does not fit ${m.f}`);
    if(g.rp&&(!m.a[g.rp]||m.a[g.rp]==='block'))e.push(`Give ${g.rp} a route for the RPO`)}
  for(const k of PB_ELIG){const a=m.a[k];if(a&&a.w){if(!a.w.length)e.push(`${k}: draw at least one point`);const r=pbRouteErr(m,k,a);if(r)e.push(r)}}
  if(!String(m.n||'').trim())e.push('Name the play');return e}
/* keep only what the creator could have made (imports, old saves) */
function pbClean(m){if(!m||typeof m!=='object'||!FORMS[m.f])return null;const o={n:String(m.n||'My Play').slice(0,24),f:m.f,c:m.c==='r'?'r':'p',a:{}};
  for(const k of PB_ELIG){const a=m.a&&m.a[k];if(a==='block')o.a[k]='block';else if(typeof a==='string'&&ROUTES[a]&&a[0]!=='~'&&Object.prototype.propertyIsEnumerable.call(ROUTES,a))o.a[k]=a;
    else if(a&&a.chip&&PB_CHIPR.includes(a.chip))o.a[k]={chip:a.chip};else if(a&&Array.isArray(a.w)){const d=pbRouteDef(a);if(d){o.a[k]={w:d.w};if(a.stop)o.a[k].stop=1}}}
  if(o.c==='p'){if(m.pa)o.pa=1;if(PB_ELIG.includes(m.sc))o.sc=m.sc;if(m.bt)o.bt=m.bt>0?1:-1}
  else{const g=m.g||{};if(!RUN_K[g.k])return null;o.g={k:g.k,c:String(g.c||''),d:g.d<0?-1:1};if(PB_ELIG.includes(g.rp))o.g.rp=g.rp}
  return pbValidate(o).length?null:o}
function pbStore(m){const L=LG;if(!Array.isArray(L.myPlays))L.myPlays=[];m=Object.assign({},m);
  for(const k of ['pa','sc','bt'])if(!m[k])delete m[k];if(m.c==='p')delete m.g;
  const i=m.i!=null?L.myPlays.findIndex(x=>x.i===m.i):-1;
  if(i>=0)L.myPlays[i]=m;else{if(L.myPlays.length>=PB_MAX){toast(`The playbook holds ${PB_MAX} custom plays`);return null}m.i=L.myPlaysSeq=Math.max(L.myPlaysSeq||0,...L.myPlays.map(x=>x.i||0))+1;L.myPlays.push(m)}
  pbSync(true);if(typeof saveNow==='function')saveNow(true);return pbByKey(m.i)}
function pbDelete(i){LG.myPlays=(LG.myPlays||[]).filter(x=>x.i!==i);pbSync(true);saveNow(true)}
/* share codes: GLP1 + LZ base64 of the plays (no keys) */
function pbExport(list){return 'GLP1'+lzB64(JSON.stringify((list||LG.myPlays||[]).map(m=>{const o=Object.assign({},m);delete o.i;return o})))}
function pbImport(code){code=String(code||'').trim().replace(/\s+/g,'');if(!code.startsWith('GLP1'))throw new Error('Not a playbook code');
  let arr;try{arr=JSON.parse(LZString.decompressFromBase64(code.slice(4)))}catch(e){throw new Error('That code is damaged')}if(!Array.isArray(arr))throw new Error('That code is damaged');
  let n=0,skip=0;for(const x of arr){const m=pbClean(x);if(!m){skip++;continue}if((LG.myPlays||[]).length>=PB_MAX){skip++;continue}m.n=pbUniq(m.n);if(pbStore(m))n++}
  return {n,skip}}

/* ---------- Team › Playbook ---------- */
const PBV={f:'all',q:''};
const PB_FILTERS=[['all','All'],['pass','Pass'],['run','Run'],['rpo','RPO/Option'],['pa','Play-action'],['screen','Screens'],['trick','Trick'],['mine','My plays']];
const pbFilt=(p,f)=>f==='all'||(f==='mine'?!!p.custom:p.tab==='goal'?f===(p.cat==='run'?'run':'pass'):p.tab===f);
const pbKind=p=>p.custom?p.tag:p.run?(p.run.rpo?'RPO':p.run.read||p.run.triple||p.run.option?'Option':'Run'):p.screen?'Screen':p.pa?'Play-action':p.quick?'Quick game':'Dropback';
function pbHay(p){return [p.name,p.form,(FORMS[p.form]||{}).g,pbKind(p),...Object.values(p.r||{}).map(r=>PB_RNAME[r]||(r[0]==='~'?'custom':r))].join(' ').toLowerCase()}
function pbListHTML(){
  const q=PBV.q.trim().toLowerCase(),list=PLAYBOOK.filter(p=>pbFilt(p,PBV.f)&&(!q||q.split(/\s+/).every(w=>pbHay(p).includes(w))));
  if(!list.length)return `<div class="card pbk-empty"><p class="note">${PBV.f==='mine'&&!q?'No custom plays yet. <b>Create play</b> builds one from scratch; any play’s <b>Duplicate &amp; edit</b> starts from it.':'No plays match.'}</p></div>`;
  const groups=[];for(const f of Object.keys(FORMS)){const g=FORMS[f].g;if(!groups.includes(g))groups.push(g)}
  return groups.map(g=>{const ps=list.filter(p=>FORMS[p.form].g===g);if(!ps.length)return '';
    return `<section class="pbk-grp"><h3>${esc(g)} <small>${ps.length}</small></h3><div class="pbk-grid">${ps.map(p=>`<button class="pbk-card${p.custom?' mine':''}" data-pb="${p.id}">${playSVG(p)}<b>${esc(p.name)}</b><small>${esc(p.form)}</small>${p.custom?'<i class="pbk-tag">Mine</i>':''}</button>`).join('')}</div></section>`}).join('')}
function hubPlaybook(){pbSync();const mine=pbMine().length;
  return `<div class="pbk"><div class="card pbk-top"><div class="pbk-hd"><div><div class="eyebrow">${esc(T(LG.user).city)} offense</div><div class="h2">Playbook</div><small class="note">${PLAYBOOK.length} plays · ${mine} of ${PB_MAX} custom</small></div>
    <div class="pbk-act"><button class="btn" id="pbNew">${ICO_PB.plus}Create play</button><button class="btn ghost" id="pbPrac">Practice</button><button class="btn ghost" id="pbShare">Share</button></div></div>
    <label class="pbk-q">${ICO_PB.search}<input id="pbQ" type="search" placeholder="Search plays, formations, routes" value="${esc(PBV.q)}" autocomplete="off" enterkeyhint="search"></label>
    <div class="pbk-chips">${PB_FILTERS.map(([k,l])=>`<button class="chip" data-pf="${k}" aria-pressed="${PBV.f===k}">${l}${k==='mine'?` <i>${mine}</i>`:''}</button>`).join('')}</div></div>
    <div id="pbList">${pbListHTML()}</div></div>`}
const ICO_PB={plus:'<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>',
  search:'<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><circle cx="10.5" cy="10.5" r="6" stroke="currentColor" stroke-width="1.75" fill="none"/><path d="m15 15 5 5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>'};
function pbRefresh(){const l=$('#pbList');if(l)l.innerHTML=pbListHTML();document.querySelectorAll('[data-pf]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pf===PBV.f)));pbBindList()}
function pbBindList(){document.querySelectorAll('#pbList [data-pb]').forEach(b=>b.onclick=()=>{ac();pbDetail(+b.dataset.pb)})}
function pbBind(){
  if(TAB==='practice')return prBind();
  on('pbNew',()=>{ac();pcOpen(null)});on('pbPrac',()=>{ac();showHub('practice')});on('pbShare',()=>{ac();pbShareModal()});
  document.querySelectorAll('[data-pf]').forEach(b=>b.onclick=()=>{ac();PBV.f=b.dataset.pf;pbRefresh()});
  const q=$('#pbQ');if(q){let t=0;q.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{PBV.q=q.value;pbRefresh()},120)}}
  pbBindList()}
/* one line per player: what he does on the play */
function pbAsg(p,k){const r=p.r&&p.r[k],R=p.run;
  if(R&&R.carrier===k)return `Ball carrier · ${(p.custom?p.tag.replace(' · RPO',''):p.name)}${R.jet?'':R.gap<0?' left':' right'}`;
  if(R&&R.lead===k)return 'Lead blocker';if(R&&R.rpo&&R.rpo.includes(k)&&r)return 'RPO read · '+pbRLabel(r);
  if(R)return k==='R'&&R.read?'Mesh, then block':'Block';
  if(!r||r==='block')return 'Block';const s=p.screen===k?'Screen · ':'';return s+pbRLabel(r)}
function pbRLabel(r){if(PB_RNAME[r])return PB_RNAME[r];const d=ROUTES[r];if(!d)return 'Route';if(d.chip)return 'Chip, then '+(PB_RNAME[d.n]||d.n).toLowerCase();return 'Drawn route · '+pbGeo(d)}
function pbDetail(id){const p=PLAYBOOK[id];if(!p)return;const F=FORMS[p.form],role=pbRoles(p.form),beats=[...new Set([...(p.v||'')])].map(c=>PB_BEATS[c]).filter(Boolean);
  const keys=p.run&&p.run.carrier==='QB'?['QB',...PB_ELIG]:PB_ELIG;
  openModal(`<div class="pbk-det"><div class="pbk-art">${playSVG(p)}</div><div class="eyebrow">${esc(F.g)} · ${esc(F.pers)} personnel${p.custom?' · <span class="tag gold">My play</span>':''}</div><div class="h2">${esc(p.name)}</div>
    <p class="note">${esc(p.form)} · ${esc(pbKind(p))}${p.pa?' · play-action':''}${p.boot?' · rollout '+(p.boot>0?'right':'left'):''}${p.two?' · 2-minute':''}</p>
    <div class="pbk-asg">${keys.map(k=>`<div class="lrow"><span class="l"><span class="num">${k==='R'?'RB':k}</span><span>${esc(pbAsg(p,k))}</span></span><small class="note">${esc(role[k]||'')}</small></div>`).join('')}</div>
    <div class="pbk-beats"><em>Beats</em>${beats.length?beats.map(b=>`<span class="tag">${esc(b)}</span>`).join(''):'<span class="note">A change-up</span>'}</div>
    <div class="pbk-btns"><button class="btn" id="pbEdit">${p.custom?'Edit':'Duplicate &amp; edit'}</button><button class="btn ghost" id="pbTest">Test in practice</button>${p.custom?'<button class="btn ghost" id="pbDup">Duplicate</button><button class="btn ghost" id="pbDel">Delete</button>':''}<button class="btn ghost" id="pbX">Close</button></div></div>`);
  on('pbX',closeModal);on('pbTest',()=>{closeModal();prStart(p)});
  on('pbEdit',()=>{closeModal();const m=pbToDraft(p);if(!p.custom){delete m.i;m.n=pbUniq(p.name.slice(0,19)+' Copy')}pcOpen(m)});
  on('pbDup',()=>{closeModal();const m=pbToDraft(p);delete m.i;m.n=pbUniq(m.n);pcOpen(m)});
  on('pbDel',()=>{const b=$('#pbDel');if(b.dataset.c){closeModal();pbDelete(p.ck);toast('Deleted '+p.name);rerender()}else{b.dataset.c=1;b.textContent='Tap again to delete'}})}
function pbShareModal(){const mine=LG.myPlays||[];
  openModal(`<div class="pbk-share"><div class="eyebrow">Share</div><div class="h2">Playbook code</div>
    <p class="note">${mine.length?`Your ${mine.length} custom play${mine.length>1?'s':''} as a text code. Copy it, then paste it into another dynasty.`:'No custom plays to share yet.'}</p>
    ${mine.length?`<textarea id="pbCode" readonly rows="4">${esc(pbExport())}</textarea><div class="pbk-btns"><button class="btn" id="pbCopy">Copy code</button></div>`:''}
    <div class="eyebrow" style="margin-top:14px">Import</div><textarea id="pbIn" rows="3" placeholder="Paste a GLP1 code"></textarea>
    <div class="pbk-btns"><button class="btn ghost" id="pbImp">Import plays</button><button class="btn ghost" id="pbX">Close</button></div><p class="note" id="pbMsg"></p></div>`);
  on('pbX',closeModal);
  on('pbCopy',()=>{const t=$('#pbCode');t.select();let ok=false;try{if(navigator.clipboard){navigator.clipboard.writeText(t.value);ok=true}}catch(e){}try{ok=document.execCommand('copy')||ok}catch(e){}toast(ok?'Code copied':'Select the code and copy it')});
  on('pbImp',()=>{try{const r=pbImport($('#pbIn').value);$('#pbMsg').textContent=r.n?`Imported ${r.n} play${r.n>1?'s':''}${r.skip?` · ${r.skip} skipped`:''}`:'Nothing imported'+(r.skip?` · ${r.skip} skipped (invalid or the book is full)`:'');if(r.n){toast(`Imported ${r.n} play${r.n>1?'s':''}`);setTimeout(()=>{closeModal();PBV.f='mine';rerender()},700)}}catch(e){$('#pbMsg').textContent=e.message}})}

/* ---------- the creator ---------- */
let PCX=null;
const PC_SPD={WR:8,TE:7,RB:7.6,QB:6};
function pcBlank(){return {n:'',f:'Gun Doubles',c:'p',a:{},g:{k:'iz',c:'R',d:1}}}
function pcOpen(m){
  if(!LG)return;pbSync();const nw=!m;m=m?JSON.parse(JSON.stringify(m)):pcBlank();if(!m.a)m.a={};if(!m.g)m.g={k:'iz',c:'R',d:1};
  PCX={m,sel:'X',tool:null,hist:[],named:!!(m.n&&!nw),edit:m.i!=null,fm:false,err:[],anim:null,drag:null};
  if(!m.n)m.n=pcAutoName(m);
  let el=$('#pcx');if(!el){el=document.createElement('div');el.id='pcx';el.className='screen pcx';el.setAttribute('role','dialog');el.setAttribute('aria-label','Play creator');document.body.appendChild(el)}
  el.innerHTML=`<header class="pcx-hd"><button class="pcx-ic" id="pcxX" aria-label="Close">${'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'}</button>
    <div class="pcx-tt"><small>${PCX.edit?'Edit play':'Create play'}</small><input id="pcxName" maxlength="24" aria-label="Play name" autocomplete="off"></div><button class="btn sm" id="pcxSave">Save</button></header>
    <div class="pcx-body"><div class="pcx-fw"><svg id="pcxF" role="img" aria-label="Play diagram"></svg><div class="pcx-tools"><button id="pcxUndo">Undo</button><button id="pcxClr">Clear</button><button id="pcxAni" class="go">Animate</button></div><div class="pcx-tip" id="pcxTip"></div></div>
    <div class="pcx-panel" id="pcxP"></div></div>`;
  el.hidden=false;document.documentElement.classList.add('pcx-on');
  $('#pcxName').value=m.n;$('#pcxName').oninput=e=>{PCX.m.n=e.target.value;PCX.named=!!e.target.value.trim()};
  $('#pcxX').onclick=()=>{ac();pcClose()};$('#pcxSave').onclick=()=>{ac();pcSave()};
  $('#pcxUndo').onclick=()=>{ac();if(!PCX.hist.length)return toast('Nothing to undo');PCX.m=JSON.parse(PCX.hist.pop());pcDraw()};
  $('#pcxClr').onclick=()=>{ac();pcPush();PCX.m.a={};delete PCX.m.sc;delete PCX.m.pa;delete PCX.m.bt;if(PCX.m.g)delete PCX.m.g.rp;pcDraw();toast('Cleared · Undo brings it back')};
  $('#pcxAni').onclick=()=>{ac();PCX.anim?pcAnimStop():pcAnimate()};
  const sv=$('#pcxF');sv.onpointerdown=pcDown;sv.onpointermove=pcMove;sv.onpointerup=sv.onpointercancel=pcUp;
  pcOnResize=()=>{if(PCX&&!$('#pcx').hidden)pcDraw()};addEventListener('resize',pcOnResize);
  pcDraw()}
let pcOnResize=null;
function pcClose(){pcAnimStop();const el=$('#pcx');if(el)el.hidden=true;document.documentElement.classList.remove('pcx-on');if(pcOnResize)removeEventListener('resize',pcOnResize);PCX=null;if(TAB==='playbook'&&!$('#hub').hidden)rerender()}
function pcPush(){PCX.hist.push(JSON.stringify(PCX.m));if(PCX.hist.length>60)PCX.hist.shift()}
function pcAutoName(m){
  if(m.c==='r'){const g=m.g||{},K=RUN_K[g.k]||RUN_K.iz;return pbUniq((g.rp?'RPO ':'')+K.n+(K.nodir?'':g.d<0?' Left':' Right'),m.i)}
  const p=pbBuild(Object.assign({},m,{i:'n'}));const cls={};if(p)for(const k in p.r){const rt=ROUTES[p.r[k]];if(rt)cls[pbClass(p.r[k],rt)]=1}
  if(p)pbUnreg(p);
  const c=k=>!!cls[k],fam=(FORMS[m.f]||{}).g||'',pre=m.sc?'':m.bt?'Boot ':m.pa?'PA ':'';
  let n=m.sc?`${m.sc==='R'?'RB':m.sc} Screen`:c('hitch')&&c('corner')?'Smash':c('shallow')&&c('dig')?'Mesh':c('dig')&&(c('vert')||c('post'))?'Dagger':c('flat')&&(c('out')||c('corner'))&&c('vert')?'Flood':c('curl')&&c('flat')?'Curl Flat':c('slant')&&c('flat')?'Slant Flat':c('vert')&&Object.keys(cls).length===1?'Verticals':c('post')?'Post Shot':c('slant')?'Slants':c('hitch')?'Hitch':Object.keys(cls).length?'Custom':'New Play';
  return pbUniq(pre+(m.sc?'':m.f.replace(/^Gun |^Singleback |^Pistol /,'').replace('Singleback','Ace')+' ')+n,m.i)}
const pcLand=()=>innerWidth>innerHeight;
/* yards (x = toward the defense, y = across; FORMS units, ball at 0,0) ↔ diagram units */
const pcTo=(x,y)=>pcLand()?[x,y]:[y,-x],pcFrom=(a,b)=>pcLand()?[a,b]:[-b,a];
function pcPos(k){const F=FORMS[PCX.m.f];return k==='OL'?null:F[k]}
function pcAbs(k,a){const [x0,y0]=pcPos(k),inD=pbInD(y0),def=typeof a==='string'?ROUTES[a]:a&&a.chip?ROUTES[a.chip]:a;if(!def||!def.w||!def.w.length)return null;
  const pts=[[x0,y0],...def.w.map(([f,i])=>[x0+f,clamp(y0+i*inD,-25.6,25.6)])];
  if(!def.stop){const p=pts[pts.length-2],z=pts[pts.length-1],dx=z[0]-p[0],dy=z[1]-p[1],d=hyp(dx,dy)||1,ext=Math.min(9,Math.max(4,32-z[0]));pts.push([z[0]+dx/d*ext,clamp(z[1]+dy/d*ext,-25.8,25.8)])}
  return {pts,stop:!!def.stop,chip:!!(a&&a.chip),drawn:!!(a&&a.w)}}
function pcIsRun(){return PCX.m.c==='r'}
function pcRouteKeys(){const m=PCX.m;if(m.c==='p')return PB_ELIG;return m.g&&m.g.rp?[m.g.rp]:[]}
function pcDraw(){if(!PCX)return;pcSvg();pcPanel()}
function pcSvg(){
  const m=PCX.m,F=FORMS[m.f],land=pcLand(),sv=$('#pcxF');if(!sv||!F)return;const role=pbRoles(m.f);
  const vb=land?[-12,-26.7,46,53.4]:[-26.7,-31,53.4,43];sv.setAttribute('viewBox',vb.join(' '));sv.setAttribute('preserveAspectRatio','xMidYMid meet');
  const P=(x,y)=>pcTo(x,y).map(v=>+v.toFixed(2)).join(','),L=(x1,y1,x2,y2,a)=>`<line x1="${pcTo(x1,y1)[0]}" y1="${pcTo(x1,y1)[1]}" x2="${pcTo(x2,y2)[0]}" y2="${pcTo(x2,y2)[1]}" ${a}/>`;
  let s=`<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" class="pcf-turf"/>`;
  for(let yd=-10;yd<=40;yd+=5)s+=L(yd,-26.67,yd,26.67,`class="pcf-yl${yd%10?'':' ten'}"`);
  for(let yd=-11;yd<=40;yd++)if(yd%5)s+=L(yd,-3.4,yd,-2.9,'class="pcf-hm"')+L(yd,2.9,yd,3.4,'class="pcf-hm"')+L(yd,-26.4,yd,-25.6,'class="pcf-hm"')+L(yd,25.6,yd,26.4,'class="pcf-hm"');
  s+=L(0,-26.67,0,26.67,'class="pcf-los"')+L(10,-26.67,10,26.67,'class="pcf-fd"');
  for(const t of [10,20,30]){const [a,b]=pcTo(t,-21);s+=`<text x="${a}" y="${b}" class="pcf-num" transform="rotate(${land?90:0} ${a} ${b})">${t}</text>`}
  /* routes */
  const sel=PCX.sel,rk=pcRouteKeys();let rs='';
  for(const k of rk){const a=m.a[k];if(!a||a==='block')continue;const r=pcAbs(k,a);if(!r)continue;const hot=k===sel,scr=m.sc===k;
    const pts=r.pts.map(([x,y])=>P(x,y)).join(' ');rs+=`<polyline points="${pts}" class="pcf-rt${hot?' on':''}${scr?' scr':''}${r.drawn?' drawn':''}${m.c==='r'?' rpo':''}" marker-end="url(#${r.stop?'pcStop':'pcArr'}${hot?'S':''})"/>`;
    if(r.chip){const [x0,y0]=pcPos(k);rs+=`<path d="M${P(x0,y0)} L${P(x0+1.1,y0+(y0<=0?1:-1)*1.2)}" class="pcf-chip"/>`}}
  /* blocks */
  for(const k of PB_ELIG){const a=m.a[k],[x0,y0]=pcPos(k),blk=m.c==='r'?!rk.includes(k)&&!(m.g&&pcCarrier()===k):(!a||a==='block');
    if(blk){const [a1,b1]=pcTo(x0+.4,y0),[a2,b2]=pcTo(x0+1.6,y0),[c1,d1]=pcTo(x0+1.6,y0-.9),[c2,d2]=pcTo(x0+1.6,y0+.9);rs+=`<path d="M${a1},${b1} L${a2},${b2} M${c1},${d1} L${c2},${d2}" class="pcf-blk"/>`}}
  /* run: the carrier's path and the QB's read */
  if(m.c==='r'){const o=pbRunObj(m);if(o){const ck=o.carrier,[x0,y0]=ck==='QB'?F.QB:pcPos(ck),gy=o.jet?(y0>0?-9:9):o.gap;
    const mesh=ck==='QB'?[F.QB[0]+.6,F.QB[1]+o.gap*.25]:[Math.max(x0,F.QB[0])+.4,(F.QB[1]+y0)/2+(o.counter?-o.gap*.35:0)];
    rs+=`<polyline points="${[[x0,y0],mesh,[1,gy],[8,gy+(o.toss||Math.abs(gy)>5?Math.sign(gy)*2.5:0)]].map(q=>P(q[0],q[1])).join(' ')}" class="pcf-run" marker-end="url(#pcArrR)"/>`;
    if(o.read){const [qx,qy]=F.QB;rs+=`<polyline points="${[[qx,qy],[qx+1,qy-o.gap*1.6-2],[qx+6,qy-o.gap*1.6-2.5]].map(q=>P(q[0],q[1])).join(' ')}" class="pcf-read" marker-end="url(#pcArr)"/>`}
    if(o.lead){const [lx,ly]=pcPos(o.lead);rs+=`<polyline points="${[[lx,ly],[1.2,o.gap*.9]].map(q=>P(q[0],q[1])).join(' ')}" class="pcf-lead" marker-end="url(#pcStop)"/>`}}}
  else if(m.bt){const [qx,qy]=F.QB;rs+=`<polyline points="${[[qx,qy],[qx-1.4,qy+m.bt*1.5],[qx-1,qy+m.bt*8]].map(q=>P(q[0],q[1])).join(' ')}" class="pcf-read" marker-end="url(#pcArr)"/>`}
  else if(m.pa){const [qx,qy]=F.QB,[rx,ry]=F.R;rs+=`<polyline points="${[[qx,qy],[qx-1.6,(qy+ry)/2],[qx-2.5,qy]].map(q=>P(q[0],q[1])).join(' ')}" class="pcf-read"/>`}
  s+=`<defs>${[['pcArr','#ECE9E2'],['pcArrS','#F2C230'],['pcArrR','#F2C230']].map(([id,c])=>`<marker id="${id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9z" fill="${c}"/></marker>`).join('')}${[['pcStop','#ECE9E2'],['pcStopS','#F2C230']].map(([id,c])=>`<marker id="${id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M5,0 L5,10" stroke="${c}" stroke-width="2.6"/></marker>`).join('')}</defs>`+rs;
  /* line + backs */
  for(const dy of [-2.2,-1.1,0,1.1,2.2]){const [a,b]=pcTo(-.7,dy);s+=`<rect x="${a-.75}" y="${b-.75}" width="1.5" height="1.5" class="pcf-ol"/>`}
  {const [a,b]=pcTo(0,0);s+=`<ellipse cx="${a}" cy="${b}" rx="${land?.55:.38}" ry="${land?.38:.55}" class="pcf-ball"/>`}
  const car=m.c==='r'?pcCarrier():null;
  for(const k of ['QB',...PB_ELIG]){const [x,y]=F[k],[a,b]=pcTo(x,y),on=k===sel&&k!=='QB'&&rk.includes(k),lbl=k==='R'?'RB':k;
    s+=`<g class="pcf-pl${on?' on':''}${k==='QB'?' qb':''}${car===k?' car':''}" data-k="${k}"><circle cx="${a}" cy="${b}" r="1.25"/><text x="${a}" y="${b+.5}">${lbl==='RB'?'R':lbl==='QB'?'Q':lbl}</text></g>`}
  /* waypoint handles (drawing) */
  const a=m.a[sel];if(a&&a.w&&rk.includes(sel)){const [x0,y0]=pcPos(sel),inD=pbInD(y0);a.w.forEach(([f,i],j)=>{const [hx,hy]=pcTo(x0+f,clamp(y0+i*inD,-25.6,25.6));s+=`<circle cx="${hx}" cy="${hy}" r="1.05" class="pcf-wp" data-wp="${j}"/><text x="${hx}" y="${hy+.42}" class="pcf-wpn">${j+1}</text>`})}
  s+=`<g id="pcxA"></g>`;sv.innerHTML=s;
  const tip=$('#pcxTip');if(tip){const d=a&&a.w&&rk.includes(sel);tip.textContent=PCX.anim?'':d?(a.w.length<4?`Tap the field to add point ${a.w.length+1} of 4 · drag a point to move it`:'Drag a point to move it · 4 points max'):''}
}
function pcCarrier(){const m=PCX.m,cs=pbCarriers((m.g||{}).k,m.f);return cs.includes(m.g.c)?m.g.c:cs[0]||null}
function pcSvgPt(e){const sv=$('#pcxF'),pt=sv.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(sv.getScreenCTM().inverse());return pcFrom(q.x,q.y)}
function pcDown(e){if(!PCX||PCX.anim)return;const [x,y]=pcSvgPt(e),m=PCX.m,k=PCX.sel,a=m.a[k],rk=pcRouteKeys();
  if(a&&a.w&&rk.includes(k)){const [x0,y0]=pcPos(k),inD=pbInD(y0);let bi=-1,bd=2;a.w.forEach(([f,i],j)=>{const d=hyp(x0+f-x,clamp(y0+i*inD,-25.6,25.6)-y);if(d<bd){bd=d;bi=j}});
    if(bi>=0){pcPush();PCX.drag={j:bi};$('#pcxF').setPointerCapture(e.pointerId);return}}
  /* a tap on another player selects him */
  const F=FORMS[m.f];for(const q of PB_ELIG){if(q===k)continue;if(hyp(F[q][0]-x,F[q][1]-y)<1.7){PCX.sel=q;haptic('light');pcDraw();return}}
  if(a&&a.w&&rk.includes(k)){if(a.w.length>=4)return toast('Four points max · drag one to move it');const w=pcSnap(k,x,y);if(!pcFits(k,a.w.concat([w])))return;pcPush();a.w.push(w);PCX.drag={j:a.w.length-1};$('#pcxF').setPointerCapture(e.pointerId);haptic('light');pcDraw();return}
  if(rk.includes(k)&&(!a||a==='block')&&m.c==='p'){/* tap past the line with nothing assigned: start drawing */if(x>-.5){pcPush();m.a[k]={w:[pcSnap(k,x,y)]};pcDraw()}}}
function pcMove(e){if(!PCX||!PCX.drag)return;const [x,y]=pcSvgPt(e),a=PCX.m.a[PCX.sel];if(!a||!a.w)return;const w=pcSnap(PCX.sel,x,y),nw=a.w.slice();nw[PCX.drag.j]=w;
  if(nw[PCX.drag.j][0]===a.w[PCX.drag.j][0]&&nw[PCX.drag.j][1]===a.w[PCX.drag.j][1])return;if(!pcFits(PCX.sel,nw,true))return;a.w=nw;pcSvg()}
function pcUp(){if(!PCX||!PCX.drag)return;PCX.drag=null;PCX.m.n=PCX.named?PCX.m.n:pcAutoName(PCX.m);pcPanel()}
/* snap to whole yards from the player, inside the field */
function pcSnap(k,x,y){const [x0,y0]=pcPos(k),inD=pbInD(y0);const ax=clamp(Math.round(x-x0)+x0,-8,40),ay=clamp(y,-25.4,25.4);return [Math.round(ax-x0),Math.round((ay-y0)*inD)]}
function pcFits(k,w,quiet){const e=pbRouteErr(PCX.m,k,{w});if(e&&!quiet)toast(e.replace(/^\w: /,''));return !e}
/* the side panel: mode, formation, player, assignment, tags */
function pcPanel(){
  const m=PCX.m,el=$('#pcxP');if(!el)return;const role=pbRoles(m.f),F=FORMS[m.f],run=m.c==='r';if(!PCX.named)m.n=pcAutoName(m);const nm=$('#pcxName');if(nm&&document.activeElement!==nm)nm.value=m.n;
  const seg=(id,opts,cur)=>`<div class="pcx-seg" role="group">${opts.map(([k,l,dis])=>`<button data-${id}="${k}" aria-pressed="${String(cur)===String(k)}"${dis?' disabled':''}>${l}</button>`).join('')}</div>`;
  let h=`<div class="pcx-row">${seg('mode',[['p','Pass'],['r','Run']],m.c)}<button class="pcx-fm" id="pcxFm" aria-expanded="${PCX.fm}"><small>Formation · ${esc(F.pers)}</small><b>${esc(m.f)}</b><i>▾</i></button></div>`;
  if(PCX.fm){const by={};for(const [f,v] of Object.entries(FORMS))(by[v.pers]=by[v.pers]||[]).push(f);
    h+=`<div class="pcx-forms">${Object.keys(by).sort().map(p=>`<div><em>${p} personnel</em><div>${by[p].map(f=>`<button data-fm="${esc(f)}" aria-pressed="${f===m.f}">${esc(f)}</button>`).join('')}</div></div>`).join('')}</div>`}
  const rk=pcRouteKeys();
  if(run){const g=m.g;
    h+=`<div class="pcx-h">Run concept</div><div class="pcx-grid">${Object.entries(RUN_K).map(([k,K])=>{const ok=pbCarriers(k,m.f).length;return `<button data-rk="${k}" aria-pressed="${g.k===k}"${ok?'':' disabled'}>${K.n}</button>`}).join('')}</div>`;
    const cs=pbCarriers(g.k,m.f),car=pcCarrier();
    if(cs.length)h+=`<div class="pcx-h">Ball carrier${RUN_K[g.k].nodir?'':' · direction'}</div><div class="pcx-row">${seg('rc',cs.map(k=>[k,(k==='R'?'RB':k)+' · '+role[k]]),car)}${RUN_K[g.k].nodir?'':seg('rd',[[-1,'◀ Left'],[1,'Right ▶']],g.d<0?-1:1)}</div>`;
    else h+=`<p class="pcx-err">${esc(RUN_K[g.k].n)} needs a different formation.</p>`;
    if(RUN_RPO.has(g.k)){const rcv=PB_ELIG.filter(k=>k!==car&&role[k]!=='OL');h+=`<div class="pcx-h">RPO · pass read to one receiver</div><div class="pcx-row">${seg('rp',[['','Off'],...rcv.map(k=>[k,k==='R'?'RB':k])],g.rp||'')}</div>`}}
  if(rk.length){if(!rk.includes(PCX.sel))PCX.sel=rk[0];const k=PCX.sel,a=m.a[k],ty=!a||a==='block'?'block':typeof a==='string'?'route':a.chip?'chip':'draw',canChip=!run&&(role[k]==='RB'||role[k]==='TE');
    if(!run)h+=`<div class="pcx-h">Player</div><div class="pcx-pl">${PB_ELIG.map(q=>{const x=m.a[q];return `<button data-sel="${q}" aria-pressed="${q===k}"><b>${q==='R'?'RB':q}<i>${esc(role[q])}</i></b><small>${esc(!x||x==='block'?'Block':typeof x==='string'?PB_RNAME[x]||x:x.chip?'Chip + '+(PB_RNAME[x.chip]||x.chip).toLowerCase():'Drawn')}</small></button>`}).join('')}</div>`;
    h+=`<div class="pcx-h">${k==='R'?'RB':k} · ${esc(role[k])} assignment</div><div class="pcx-row">${seg('ty',[['route','Route'],['draw','Draw'],...(run?[]:[['block','Block']]),...(canChip?[['chip','Chip']]:[])],ty)}</div>`;
    if(ty==='route'||ty==='block'&&!run&&PCX.tool==='route'){const lib=Object.keys(ROUTES).filter(r=>r!=='dblback').sort((x,y)=>(RDC[x]!=null?RDC[x]:2)-(RDC[y]!=null?RDC[y]:2));
      h+=`<div class="pcx-rts">${lib.map(r=>`<button data-rt="${r}" aria-pressed="${a===r}">${pcRouteIcon(r,F[k][1])}<span>${PB_RNAME[r]||r}</span></button>`).join('')}</div>`}
    else if(ty==='draw')h+=`<p class="note pcx-note">${a.w.length<4?`Tap the field to add point ${a.w.length+1} of 4 (1-yard grid)`:'Four points placed'} · drag a point to move it.</p><div class="pcx-row"><button class="pcx-b" id="pcxWpU"${a.w.length?'':' disabled'}>Remove last point</button><button class="pcx-b" id="pcxWpC">Clear route</button>${seg('end',[[0,'Keep running'],[1,'Sit']],a.stop?1:0)}</div>`;
    else if(ty==='chip')h+=`<p class="note pcx-note">Chips the edge rusher for a beat, then releases.</p><div class="pcx-rts">${PB_CHIPR.map(r=>`<button data-chip="${r}" aria-pressed="${a.chip===r}">${pcRouteIcon(r,F[k][1])}<span>${PB_RNAME[r]}</span></button>`).join('')}</div>`;
    else h+=`<p class="note pcx-note">Stays in to block.</p>`}
  if(!run){const recv=PB_ELIG.filter(k=>m.a[k]&&m.a[k]!=='block');
    h+=`<div class="pcx-h">Tags</div><div class="pcx-row">${seg('pa',[[0,'No fake'],[1,'Play-action']],m.pa?1:0)}${seg('bt',[[-1,'Boot left'],[0,'Dropback'],[1,'Boot right']],m.sc?0:m.bt||0)}</div>
      <div class="pcx-row">${seg('sc',[['','No screen'],...recv.map(k=>[k,'Screen '+(k==='R'?'RB':k)])],m.sc||'')}</div>`}
  PCX.err=pbValidate(m);h+=PCX.err.length?`<p class="pcx-err">${esc(PCX.err[0])}</p>`:`<p class="pcx-ok">Ready · ${esc(pcSummary())}</p>`;
  el.innerHTML=h;pcBindPanel()}
function pcSummary(){const p=pbBuild(Object.assign({},PCX.m,{i:'s'}));if(!p)return '';pbUnreg(p);const b=[...new Set([...(p.v||'')])].map(c=>PB_BEATS[c]).filter(Boolean);return (p.tag||'')+(b.length?' · beats '+b.join(', '):'')}
function pcRouteIcon(r,sy){const d=ROUTES[r];if(!d)return '';const inD=pbInD(sy||-10),pts=[[0,0],...d.w.map(([f,i])=>[f,i*inD])];if(!d.stop){const a=pts[pts.length-2],z=pts[pts.length-1],dx=z[0]-a[0],dy=z[1]-a[1],n=hyp(dx,dy)||1;pts.push([z[0]+dx/n*5,z[1]+dy/n*5])}
  const xs=pts.map(p=>p[1]),ys=pts.map(p=>-p[0]),x0=Math.min(...xs)-2,x1=Math.max(...xs)+2,y0=Math.min(...ys)-2,y1=Math.max(...ys)+2,w=Math.max(x1-x0,y1-y0);
  return `<svg viewBox="${(x0+x1-w)/2} ${(y0+y1-w)/2} ${w} ${w}" aria-hidden="true"><polyline points="${pts.map(p=>p[1]+','+(-p[0])).join(' ')}" fill="none" stroke="currentColor" stroke-width="${w/9}" stroke-linejoin="round" stroke-linecap="round"/></svg>`}
function pcBindPanel(){const el=$('#pcxP'),m=PCX.m,b=(sel,f)=>el.querySelectorAll(sel).forEach(x=>x.onclick=()=>{ac();f(x)});
  b('[data-mode]',x=>{if(m.c===x.dataset.mode)return;pcPush();m.c=x.dataset.mode;if(m.c==='r'){if(!pbCarriers(m.g.k,m.f).length)m.g.k=Object.keys(RUN_K).find(k=>pbCarriers(k,m.f).length)||'iz'}PCX.sel=m.c==='r'?(m.g.rp||'X'):'X';pcDraw()});
  on('pcxFm',()=>{ac();PCX.fm=!PCX.fm;pcPanel()});
  b('[data-fm]',x=>{pcPush();m.f=x.dataset.fm;PCX.fm=false;if(m.c==='r'&&!pbCarriers(m.g.k,m.f).length)m.g.k=Object.keys(RUN_K).find(k=>pbCarriers(k,m.f).length)||'iz';pcDraw()});
  b('[data-rk]',x=>{pcPush();m.g.k=x.dataset.rk;const cs=pbCarriers(m.g.k,m.f);if(!cs.includes(m.g.c))m.g.c=cs[0];if(!RUN_RPO.has(m.g.k))delete m.g.rp;pcDraw()});
  b('[data-rc]',x=>{pcPush();m.g.c=x.dataset.rc;if(m.g.rp===m.g.c)delete m.g.rp;pcDraw()});b('[data-rd]',x=>{pcPush();m.g.d=+x.dataset.rd;pcDraw()});
  b('[data-rp]',x=>{pcPush();const k=x.dataset.rp;if(k){m.g.rp=k;PCX.sel=k;if(!m.a[k]||m.a[k]==='block')m.a[k]='glance'}else delete m.g.rp;pcDraw()});
  b('[data-sel]',x=>{PCX.sel=x.dataset.sel;pcDraw()});
  b('[data-ty]',x=>{const k=PCX.sel,t=x.dataset.ty,a=m.a[k];pcPush();PCX.tool=t;
    if(t==='block')m.a[k]='block';else if(t==='draw'){if(!a||!a.w)m.a[k]={w:[]}}else if(t==='chip')m.a[k]={chip:'flat'};else if(t==='route'&&(typeof a!=='string'||a==='block'))m.a[k]=pcPos(k)[1]===0&&k==='R'?'check':'go';
    if(m.sc===k&&(m.a[k]==='block'))delete m.sc;pcDraw()});
  b('[data-rt]',x=>{pcPush();m.a[PCX.sel]=x.dataset.rt;pcDraw()});b('[data-chip]',x=>{pcPush();m.a[PCX.sel]={chip:x.dataset.chip};pcDraw()});
  on('pcxWpU',()=>{ac();const a=m.a[PCX.sel];if(a&&a.w&&a.w.length){pcPush();a.w.pop();pcDraw()}});on('pcxWpC',()=>{ac();const a=m.a[PCX.sel];if(a&&a.w){pcPush();a.w=[];pcDraw()}});
  b('[data-end]',x=>{const a=m.a[PCX.sel];if(!a||!a.w)return;pcPush();if(+x.dataset.end)a.stop=1;else delete a.stop;pcDraw()});
  b('[data-pa]',x=>{pcPush();if(+x.dataset.pa)m.pa=1;else delete m.pa;pcDraw()});b('[data-bt]',x=>{pcPush();const v=+x.dataset.bt;if(v){m.bt=v;delete m.sc}else delete m.bt;pcDraw()});
  b('[data-sc]',x=>{pcPush();const k=x.dataset.sc;if(k){m.sc=k;delete m.bt}else delete m.sc;pcDraw()})}
function pcSave(){const m=PCX.m;m.n=String($('#pcxName').value||'').trim()||pcAutoName(m);const e=pbValidate(m);if(e.length){PCX.err=e;pcPanel();toast(e[0]);haptic('error');return}
  const out={n:pbUniq(m.n,m.i),f:m.f,c:m.c,a:{}};if(m.i!=null)out.i=m.i;
  const keep=m.c==='p'?PB_ELIG:(m.g.rp?[m.g.rp]:[]);for(const k of keep){const a=m.a[k];if(a==null)continue;out.a[k]=a&&a.w?Object.assign({w:a.w.map(q=>q.slice())},a.stop?{stop:1}:{}):a}
  if(m.c==='p'){if(m.pa)out.pa=1;if(m.sc)out.sc=m.sc;if(m.bt&&!m.sc)out.bt=m.bt}else{out.g={k:m.g.k,c:pcCarrier(),d:m.g.d<0?-1:1};if(m.g.rp)out.g.rp=m.g.rp}
  const p=pbStore(out);if(!p)return;toast(`Saved · ${p.name}`);haptic('success');PBV.f='mine';pcClose()}
/* route animation on the diagram: receivers at their real speeds (stems, cuts, the RB's check-release), the QB's drop */
function pcTracks(){const m=PCX.m,F=FORMS[m.f],role=pbRoles(m.f),out=[],run=m.c==='r';
  const tr=(k,pts,v,delay,cls)=>out.push({k,pts,v,delay,cls});
  if(run){const o=pbRunObj(m);if(o){const ck=o.carrier,[x0,y0]=F[ck],gy=o.jet?(y0>0?-9:9):o.gap,mesh=ck==='QB'?[F.QB[0]+.4,o.gap*.2]:[Math.max(x0,F.QB[0])+.3,(F.QB[1]+y0)/2];
      tr(ck,[[x0,y0],mesh,[1,gy],[9,gy+(Math.abs(gy)>5?Math.sign(gy)*3:0)],[20,gy+(Math.abs(gy)>5?Math.sign(gy)*5:0)]],PC_SPD[role[ck]]||7.6,o.delay||0,'car');
      if(ck!=='QB')tr('QB',[F.QB,[F.QB[0]-1,F.QB[1]+(o.read?-1:.5)],[F.QB[0]-1.5,F.QB[1]+(o.read?-o.gap*1.6-2:1)]],4,0,'')}}
  else{const [qx,qy]=F.QB;tr('QB',m.bt?[[qx,qy],[qx-2,qy+m.bt],[qx-2.5,qy+m.bt*8]]:m.pa?[[qx,qy],[qx-1.5,(qy+F.R[1])/2],[qx-3,qy]]:[[qx,qy],[Math.min(qx,-7),qy]],m.bt?5.2:4.6,0,'')}
  for(const k of pcRouteKeys()){const a=m.a[k];if(!a||a==='block')continue;const r=pcAbs(k,a);if(!r)continue;let pts=r.pts;if(r.chip){const [x0,y0]=pts[0];pts=[[x0,y0],[x0+.6,y0+(y0<=0?.6:-.6)],...pts]}
    tr(k,pts,PC_SPD[role[k]]||8,(k==='R'?.4:0)+(r.chip?.9:0)+(m.pa&&k==='R'?.5:0),r.stop?'stop':'')}
  return out}
function pcAnimate(){if(!PCX)return;const tr=pcTracks(),g=$('#pcxA');if(!g||!tr.length)return toast('Nothing to animate yet');pcAnimStop();
  $('#pcxF').classList.add('anim');$('#pcxAni').textContent='Stop';const P=(x,y)=>pcTo(x,y);
  g.innerHTML=tr.map((t,i)=>`<polyline id="pcxT${i}" points="" class="pcf-trail"/><circle id="pcxD${i}" r="1.15" class="pcf-dot ${t.cls}"/>`).join('')+`<text id="pcxClk" class="pcf-clk"></text>`;
  /* distance along a path with an acceleration ramp and a slow-down through each cut */
  const at=(t,s)=>{let d=Math.max(0,s);for(let i=1;i<t.pts.length;i++){const a=t.pts[i-1],b=t.pts[i],L=hyp(b[0]-a[0],b[1]-a[1]);if(d<=L){const u=L?d/L:0;return [[lerp(a[0],b[0],u),lerp(a[1],b[1],u)],t.pts.slice(0,i).concat([[lerp(a[0],b[0],u),lerp(a[1],b[1],u)]])]}d-=L}return [t.pts[t.pts.length-1],t.pts]};
  const vb=$('#pcxF').viewBox.baseVal,ck=$('#pcxClk');ck.setAttribute('x',vb.x+1.2);ck.setAttribute('y',vb.y+3);
  const T0=performance.now(),END=PCX.m.c==='r'?3.2:3.6,cuts=t=>t.pts.length-2;
  const step=now=>{if(!PCX||!PCX.anim)return;const T=(now-T0)/1000,tt=Math.min(T,END);
    tr.forEach((t,i)=>{const e=Math.max(0,tt-t.delay),s=e<.5?t.v*e*e:t.v*(e-.25),pen=Math.min(cuts(t),Math.floor(s/6))*t.v*.12;const [p,trail]=at(t,s-Math.max(0,pen));
      const [cx,cy]=P(p[0],p[1]),d=$('#pcxD'+i);if(d){d.setAttribute('cx',cx);d.setAttribute('cy',cy)}const l=$('#pcxT'+i);if(l)l.setAttribute('points',trail.map(q=>P(q[0],q[1]).join(',')).join(' '))});
    ck.textContent=tt.toFixed(1)+' s';
    if(T<END+.9)PCX.anim=requestAnimationFrame(step);else pcAnimStop()};
  PCX.anim=requestAnimationFrame(step)}
function pcAnimStop(){if(!PCX)return;if(PCX.anim)cancelAnimationFrame(PCX.anim);PCX.anim=null;const sv=$('#pcxF');if(sv)sv.classList.remove('anim');const b=$('#pcxAni');if(b)b.textContent='Animate';const g=$('#pcxA');if(g)g.innerHTML=''}
/* chip-and-release (05 runRoute): the back or tight end punches the nearest edge rusher, then runs his route */
function chipStep(p,dt){
  const [d,dd]=nearest(DEF,p.x,p.y,o=>(o.role==='DL'||o.role==='LB')&&o.stun<=0&&Math.abs(o.y-p.y)<6&&o.x<S.los+3.5);
  if(d&&dd<1.4&&!p.chipped){p.chipped=true;d.stun=Math.max(d.stun||0,.32);d.vx*=.3;d.vy*=.3;p.chipT=Math.min(p.chipT,play.t+.25)}
  if(d&&!p.chipped)steer(p,d.x-.7,d.y,p.spd*.55,dt);else steer(p,p.x,p.y,0,dt)}

/* ---------- practice: the real engine, your offense vs a scout defense ---------- */
const PR={dn:1,tg:10,spot:25,hash:0,front:'cpu',cov:'cpu',orig:null};
const PR_SPOTS=[[5,'Own 5'],[25,'Own 25'],[40,'Own 40'],[50,'Midfield'],[65,'Opp 35'],[80,'Opp 20'],[90,'Opp 10'],[97,'Opp 3']];
const prSpotTxt=()=>(PR_SPOTS.find(x=>x[0]===PR.spot)||[0,PR.spot<50?'Own '+PR.spot:PR.spot>50?'Opp '+(100-PR.spot):'Midfield'])[1];
function prScout(){const u=LG.user,g=typeof userGameThisWeek==='function'?userGameThisWeek():null;if(g)return T(g.h===u?g.a:g.h);
  const me=T(u),pool=LG.teams.filter(t=>t.id!==u&&t.conf===me.conf);return pool.length?pool[(LG.season+LG.week)%pool.length]:LG.teams.find(t=>t.id!==u)}
function hubPractice(){pbSync();const opp=prScout(),seg=(id,opts,cur)=>`<div class="pcx-seg wrap">${opts.map(([k,l])=>`<button data-${id}="${k}" aria-pressed="${String(cur)===String(k)}">${l}</button>`).join('')}</div>`;
  const plays=[...pbMine(),...CORE];
  return `<div class="pbk prc"><div class="card"><div class="eyebrow">Practice field</div><div class="h2">Practice</div>
    <p class="note">Run any play on the real engine against the ${esc(opp.city)} scout defense. No clock, no stats, nothing saved.</p>
    ${LG.rtg?'<p class="pcx-err">Practice is for head coaches.</p>':''}
    <div class="pcx-h">Down</div>${seg('pdn',[[1,'1st'],[2,'2nd'],[3,'3rd'],[4,'4th']],PR.dn)}
    <div class="pcx-h">Distance</div>${seg('ptg',[[1,'1'],[3,'3'],[5,'5'],[10,'10'],[15,'15'],[99,'Goal']],PR.tg>=99?99:PR.tg)}
    <div class="pcx-h">Ball on</div>${seg('psp',PR_SPOTS,PR.spot)}
    <div class="pcx-h">Hash</div>${seg('phs',[[-1,'Left'],[0,'Middle'],[1,'Right']],PR.hash)}
    <div class="pcx-h">Defensive front</div>${seg('pfr',[['cpu','CPU'],['rnd','Random'],...Object.entries(FRONTS).map(([k,v])=>[k,v.n])],PR.front)}
    <div class="pcx-h">Coverage</div>${seg('pcv',[['cpu','CPU'],['rnd','Random'],...Object.entries(COVS).map(([k,v])=>[k,v.n])],PR.cov)}
    <div class="pbk-btns"><button class="btn" id="prGo"${LG.rtg?' disabled':''}>Start practice</button><button class="btn ghost" id="prBook">Playbook</button></div></div>
    <div class="card"><div class="eyebrow">Or start with a play</div><div class="pbk-grid">${plays.slice(0,24).map(p=>`<button class="pbk-card${p.custom?' mine':''}" data-pp="${p.id}">${playSVG(p)}<b>${esc(p.name)}</b><small>${esc(p.form)}</small></button>`).join('')}</div></div></div>`}
function prBind(){const b=(s,f)=>document.querySelectorAll(s).forEach(x=>x.onclick=()=>{ac();f(x);rerender()});
  b('[data-pdn]',x=>PR.dn=+x.dataset.pdn);b('[data-ptg]',x=>PR.tg=+x.dataset.ptg);b('[data-psp]',x=>PR.spot=+x.dataset.psp);b('[data-phs]',x=>PR.hash=+x.dataset.phs);
  b('[data-pfr]',x=>PR.front=x.dataset.pfr);b('[data-pcv]',x=>PR.cov=x.dataset.pcv);
  on('prGo',()=>{ac();prStart(null)});on('prBook',()=>{ac();showHub('playbook')});
  document.querySelectorAll('[data-pp]').forEach(x=>x.onclick=()=>{ac();prStart(PLAYBOOK[+x.dataset.pp])})}
function prStart(pc){
  if(!LG||LG.rtg)return toast('Practice is for head coaches');pbSync();closeModal();
  const u=T(LG.user),opp=prScout();hideAll();
  Object.assign(S,{game:null,home:u,away:opp,userHome:true,neutral:true,qlen:LG.settings.qlen,diffMul:DIFF[LG.settings.diff]||1,aiSkill:clamp(.45+(teamOvr(opp)-3)*.13+(LG.settings.diff-1)*.08,.2,.97),
    wx:'Clear',slot:'Afternoon',ts:1,slowT:0,shake:0,paused:false,simmed:false,celebrate:null,defCall:'auto',ctrlKey:LG.settings.defPlayer||'LB0'});
  S.dc={u:{},a:{}};for(const pos of POS_ORDER){S.dc.u[pos]=depth(u,pos);S.dc.a[pos]=depth(opp,pos)}
  Object.assign(S,{tmo:{},ejected:[],otPos:0,otFirst:'home',untimed:false,toDB:[0,0],kickPenA:false,kickPen:false,clockHold:0,pbp:[],drives:[],drive:null,score:[0,0],q:1,clock:S.qlen,ot:false,otRound:0,to:[3,3],
    stats:newGameStats(),ostats:newGameStats(),pst:{},opst:{},dxp:{},clockRun:false,rzActive:false,poss:'home',dirt:{},wear:[],recv2:'away',uHist:[],aHist:[],defFront:'auto',gm:null,injured:[],fat:{},snapN:0,
    conv:false,km:null,kmTake:false,ff:false,auto:false,rtgCall:null,lastPc:null,line:[[0,0,0,0,0],[0,0,0,0,0]],lineLast:[0,0],temp:64,wind:{mph:0,ang:0}});
  if(typeof AUTO!=='undefined'){AUTO.speed=1;AUTO.exempt=null}
  applyInjuredDepth();ejectDepth();lastScore=S.score.slice();resetRenderCaches();particles=[];
  document.documentElement.style.setProperty('--opp',opp.c1);
  /* the scout front / coverage you asked for (05b's pickers otherwise; restored on exit) */
  if(!PR.orig){PR.orig={front:aiPickFront,cov:aiPickCoverage,pause:$('#pauseBtn').onclick};
    aiPickFront=function(){const p=S.practice;return p&&p.front?p.front:PR.orig.front.apply(this,arguments)};
    aiPickCoverage=function(){const p=S.practice;return p&&p.cov?p.cov:PR.orig.cov.apply(this,arguments)};
    $('#pauseBtn').onclick=()=>{if(!S.practice)return PR.orig.pause&&PR.orig.pause();if(S.phase==='live')return;S.paused=true;prMenu()}}
  S.practice={again:pc||null,n:0,front:null,cov:null};
  document.documentElement.classList.add('practice');$('#sb').hidden=false;$('#pauseBtn').hidden=false;prBug();if(typeof sbPlace==='function')sbPlace();
  if(typeof g3Show==='function'&&document.documentElement.dataset.render==='3d')g3Show(true);
  toPresnap()}
function prBug(){const t=$('#sbTag');if(t){const b=t.querySelector(':scope>b'),s=t.querySelector(':scope>small');if(b)b.textContent='Practice';if(s)s.textContent=''}const wk=document.querySelector('#wm .wk');if(wk)wk.textContent='Practice'}
/* 05 toPresnap → here (after its per-snap resets): set the situation and the scout look, then the call sheet */
function prPresnap(){const pr=S.practice;
  S.clock=S.qlen;S.playClock=1e9;S.clockRun=false;S.clockHold=0;S.preRun=0;S.conv=false;S.score=[0,0];
  S.los=clamp(PR.spot+10,11,107);S.down=PR.dn;S.firstDownX=PR.tg>=99?110:Math.min(110,S.los+PR.tg);S.ballY=PR.hash<0?HASH1:PR.hash>0?HASH2:CEN;S.rzActive=S.los>=90;
  const ck=Object.keys(COVS).filter(k=>k!=='prevent'),fk=Object.keys(FRONTS);
  pr.cov=PR.cov==='rnd'?pick(ck):PR.cov==='cpu'?null:PR.cov;pr.front=PR.front==='rnd'?pick(fk):PR.front==='cpu'?null:PR.front;S.covLock=pr.cov;S.frontLock=null;
  setupFormation(null,S.flip);$('#toBtn').hidden=true;$('#opt').hidden=true;prBug();
  if(pr.again){const pc=pr.again;pr.again=null;renderCall();pickPlay(pc)}else renderCall();
  if(typeof hud==='function')hud()}
/* 05 applyResult → here: the whistle ends the rep (no downs, no score, no possession change) */
function prAfter(){const pr=S.practice,r=play&&play.result||{kind:'tackle',x:S.los},pc=play&&play.pc;pr.n++;S.clock=S.qlen;S.clockRun=false;
  S.celebrate=null;S.celebPose=null;S.celebFlag=false;S.phase='wait';$('#celebBtn').hidden=true;$('#celebSheet').hidden=true;$('#replayBtn').hidden=true;
  const g=Math.round((r.kind==='inc'||r.kind==='int'?S.los:r.x)-S.los),fd=!['inc','int'].includes(r.kind)&&!(r.kind==='fum'&&r.defRec)&&r.x>=S.firstDownX;
  pr.last={pc,fd,txt:{td:'Touchdown',inc:'Incomplete',int:'Intercepted',sack:`Sacked · ${g} yds`,fum:r.defRec?'Fumble · lost':'Fumble · recovered',safety:'Safety'}[r.kind]||`${g>=0?'+':''}${g} yds${r.kind==='oob'?' · out of bounds':''}`};
  prMenu()}
function prMenu(){const pr=S.practice;if(!pr)return;const l=pr.last,pc=l&&l.pc;
  const o=[];if(pc)o.push({t:'Run it again',s:pc.name,f:()=>{S.paused=false;pr.again=pc;toPresnap()}});
  if(S.phase==='presnap'&&!l)o.push({t:'Resume',s:'Back to the call',cls:'alt',f:()=>{S.paused=false}});
  o.push({t:pc?'Next play':'Call a play',s:'Practice call sheet',cls:'alt',f:()=>{S.paused=false;pr.last=null;toPresnap()}},{t:'Situation',s:`${['1st','2nd','3rd','4th'][PR.dn-1]} & ${PR.tg>=99?'Goal':PR.tg} · ${prSpotTxt()}`,cls:'alt',f:()=>prExit('practice')},{t:'Exit',s:'Back to the playbook',cls:'warn',f:()=>prExit()});
  showOpt(l?`<b>Practice · ${esc(pc?pc.name:'')}</b> · ${esc(l.txt)}${l.fd?' · <span class="tag gold">First down</span>':''}`:'<b>Practice</b>',o)}
function prExit(to){if(!S.practice)return;S.practice=null;S.paused=false;
  if(PR.orig){aiPickFront=PR.orig.front;aiPickCoverage=PR.orig.cov;$('#pauseBtn').onclick=PR.orig.pause;PR.orig=null}
  ['#opt','#call','#snapBar','#hotBar'].forEach(s=>{const e=$(s);if(e)e.hidden=true});if(typeof adjClose==='function')adjClose();
  play=null;P=[];OFF=[];DEF=[];document.documentElement.classList.remove('practice');
  showHub(to||'playbook')}
/* the call sheet in practice (05g renderCall): its own head line and an Exit button */
function prHead(){return `<span class="cs-sb">Practice · vs ${esc(S.away.abbr)} scout defense · </span><b>${esc(ddText())}</b> · ${esc(spotLabel(S.los))}`}
function prQuick(){return `<button class="cs-q prx" data-prx="1" title="Leave practice">Exit<small>Practice</small></button>`}
function prBindQuick(row){const b=row.querySelector('[data-prx]');if(b)b.onclick=()=>{ac();$('#call').hidden=true;S.paused=true;prMenu()}}
