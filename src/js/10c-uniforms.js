/* =========================================================
   10c · Uniform & team builder: four uniform sets per team (Home, Away, Alternate, Throwback), game-day
   rotation, a live preview, a badge designer, stadium style, create-a-school and share codes.
   Everything is drawn from shapes, letters and colors the user picks: never a real logo or trademarked uniform.
   Storage (every key optional; missing → the generated look from the team colors, so old saves load as before):
     t.uni  = {H:{..},A:{..},L:{..},M:{..},T:{..},R:{..},P:{..}  only the fields that differ from the generated set
               (Home, Away, Alternate 1, Alternate 2, Throwback, Rivalry, Postseason)
               rot:{hm,rd,rv,pt,hc,po}  set for home / road / rivalry / night / homecoming / postseason ('' = no override)
               ask:1  pick before each game in the pregame show, helmDecal (packs) kept}
       per game (schedule): g.uni a set picked for that game, g.uniAsk 1 ask in that game's pregame
       set fields: h helmet · hf finish m|g|c · m facemask · d decal L(etter) N(umber) S(tar) B(olt) M(onogram shield)
                   G(imported logo) X(none) · dc decal color · hs helmet stripes 0-3 · hc stripe color · j jersey ·
                   n numbers · no number outline ('' auto) · sl sleeve stripes 0-3 · sc sleeve stripe color · p pants ·
                   ps pants stripes 0-3 · pc pants stripe color · k socks
                   then (appended, so older share codes decode; '' = automatic): hc2 second / outer helmet stripes ·
                   he stripe edge ('' auto, X none) · jv sleeves · jy shoulders · jc collar · jp side panels · nf number font
                   ('' block, a athletic, r rounded) · pc2 second pants stripe · ks socks 0 solid 1 striped 2 stirrups ·
                   kc sock accent · cl cleats · gv gloves.  hf: m matte, g gloss, c chrome, x metallic
     t.bdg  = {sh shield|circle|diamond|hex, tx letters, bg, rim, fg, dec none|stars|stripe|stripes|ring, dc}
     t.stad = {s1,s2 seat colors, ez solid|diag|check end zones, turf color ('' natural), mid 0 hides the midfield badge}
   uniStyle / uniColors (10-features) pick the set for a game and run the clash check; 08d draws it.
   ========================================================= */
const UNI_SETS=[['H','Home'],['A','Away'],['L','Alternate 1'],['M','Alternate 2'],['T','Throwback'],['R','Rivalry'],['P','Postseason']],UNI_IDS=UNI_SETS.map(x=>x[0]);
const UNI_SHORT={H:'Home',A:'Away',L:'Alt 1',M:'Alt 2',T:'Throwback',R:'Rivalry',P:'Post'};
const UNI_KEYS=['h','hf','m','d','dc','hs','hc','j','n','no','sl','sc','p','ps','pc','k','hc2','he','jv','jy','jc','jp','nf','pc2','ks','kc','cl','gv'],UNI_K0=16;
const UNI_X0={hc2:'',he:'',jv:'',jy:'',jc:'',jp:'',nf:'',pc2:'',ks:0,kc:'',cl:'',gv:''};
const UNI_ROT0={hm:'H',rd:'A',rv:'',pt:'',hc:'',po:''},UNI_LEGACY={color:'H',white:'A',alt:'L',rush:'T'};
let UNI_VER=1;   /* bumped on every uniform / badge / stadium change: the player, field and stadium caches compare it */
const uniHex=v=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v).toUpperCase():null;
const uniRot=t=>Object.assign({},UNI_ROT0,t&&t.uni&&t.uni.rot);
/* one generated set: trims follow the old look (numbers / stripes contrast with what they sit on) */
function uniMk(t,j,tr,p,h,k,m,x){
  const c1=t.c1||'#33415E',c2=t.c2||'#FFFFFF',n=contrasty(tr,j)?tr:inkOn(j),hc=contrasty(tr,h)?tr:contrasty(c2,h)?c2:inkOn(h),pc=contrasty(tr,p)?tr:contrasty(c1,p)?c1:inkOn(p);
  const id=t.id|0,dk=id%5,d=typeof teamLogoURL==='function'&&teamLogoURL(t)?'G':dk===3?'S':dk===4?'B':'L';
  return Object.assign({h,hf:id%3===0?'m':'g',m,d,dc:hc,hs:1,hc,j,n,no:'',sl:0,sc:n,p,ps:1,pc,k},UNI_X0,x);
}
function uniGen(t){
  const c1=t.c1||'#33415E',c2=t.c2||'#FFFFFF',ct=contrasty(c1,c2),rj=lum(c2)>.85?shade(c1,-.35):c2;
  return {H:uniMk(t,c1,ct?c2:'#FFFFFF',ct?c2:'#E6E6E6',c1,ct?c2:'#FFFFFF','#C7CCD4'),
    A:uniMk(t,'#F1F2F4',c1,'#D7DAE0',c1,c1,'#C7CCD4'),
    L:uniMk(t,'#17191F',c1,'#17191F','#17191F','#17191F',c1),
    T:uniMk(t,rj,c1,'#EDE6D6',rj,c1,'#C7CCD4',{hf:'m',d:'N',sl:3,ps:2}),
    /* Alternate 2: one color head to toe (color rush); Rivalry: a darker chrome look; Postseason: metallic helmet, white jersey */
    M:uniMk(t,c1,ct?c2:'#FFFFFF',c1,c1,c1,ct?c2:'#FFFFFF',{hf:'m',hs:0,ps:0,sl:2,gv:c1}),
    R:uniMk(t,shade(c1,-.35),ct?c2:'#FFFFFF',shade(c1,-.35),c1,shade(c1,-.35),'#17191F',{hf:'c',hs:2,sl:2,ps:2,jy:c1,ks:1}),
    P:uniMk(t,'#F1F2F4',c1,c1,c1,c1,'#C7CCD4',{hf:'x',hs:3,sl:3,ps:3,no:'#C9A227',jv:c1,ks:2,kc:c1})};
}
/* the resolved set k for team t (stored edits over the generated look) + the old field names (t trim, s socks, mask) */
const uniAl=s=>{s.t=s.n;s.s=s.k;s.mask=s.m;return s};
function uniSet(t,k){const g=uniGen(t),s=g[k]||g.H,o=t&&t.uni&&t.uni[k];if(o)for(const f of UNI_KEYS)if(o[f]!=null)s[f]=o[f];s.set=k;return uniAl(s)}
function uniClean(f,v){
  if(f==='hf')return ['m','g','c','x'].includes(v)?v:null;
  if(f==='nf')return v===''||v==='a'||v==='r'?v:null;
  if(f==='ks'){v=+v;return v>=0&&v<=2?v|0:null}
  if(f==='he'&&v==='X')return 'X';
  if(f in UNI_X0&&v==='')return '';
  if(f==='d')return typeof v==='string'&&v.length===1&&'LNSBMGX'.includes(v)?v:null;
  if(f==='hs'||f==='sl'||f==='ps'){v=+v;return v>=0&&v<=3?v|0:null}
  if(f==='no'&&v==='')return '';
  return uniHex(v);
}
/* uniColors cached per team for the current matchup / pick / edits (the renderers ask every frame) */
const UNI_CC=new Map();
function uniColorsC(team){const o=team===S.home?S.away:S.home,k=uniStyle(team)+UNI_VER+'|'+(o?o.id:'')+'|'+hostT().id+(S.game?S.game.uni:'')+team.c1+team.c2;let e=UNI_CC.get(team);if(e&&e.k===k)return e.u;const u=uniColors(team);UNI_CC.set(team,{k,u});return u}
/* set code arrays: the 16 original fields, then the newer ones with trailing defaults dropped (short codes, and a code
   from an older version, 16 long, decodes with the newer fields automatic) */
const uniArr=U=>{const a=UNI_KEYS.map(f=>U[f]==null&&f in UNI_X0?UNI_X0[f]:U[f]);while(a.length>UNI_K0&&(a[a.length-1]===''||a[a.length-1]===0))a.pop();return a};
function uniFromArr(a){if(!Array.isArray(a))return null;const o={};UNI_KEYS.forEach((f,i)=>{const v=uniClean(f,a[i]);if(v!=null)o[f]=v;else if(i>=UNI_K0&&a[i]==null)o[f]=UNI_X0[f]});return Object.keys(o).length>UNI_KEYS.length-UNI_K0?o:null}
function uniRotClean(r){const o={};if(r&&typeof r==='object')for(const k in UNI_ROT0){const v=r[k];if(v===''&&(k!=='hm'&&k!=='rd'))o[k]='';else if(UNI_IDS.includes(v))o[k]=v}return o}
/* store only what differs from the generated look */
function uniCommit(t,sets,rot,ask,keep){
  const gen=uniGen(t),u={},old=t.uni||{};
  for(const k of UNI_IDS){const d={};for(const f of UNI_KEYS){const a=sets[k][f],b=gen[k][f];if(String(a).toUpperCase()!==String(b).toUpperCase()||keep&&keep[k+'.'+f]||f==='d'&&old[k]&&old[k].d!=null)d[f]=a}if(Object.keys(d).length)u[k]=d}
  const r={};for(const x in UNI_ROT0)if(rot[x]!==UNI_ROT0[x])r[x]=rot[x];if(Object.keys(r).length)u.rot=r;if(ask)u.ask=1;if(old.helmDecal)u.helmDecal=old.helmDecal;
  if(Object.keys(u).length)t.uni=u;else delete t.uni;UNI_VER++;
}

/* ---------- share codes (LZString, like save codes) ---------- */
const uniEnc=(tag,o)=>tag+':'+LZString.compressToEncodedURIComponent(JSON.stringify(o));
function uniDec(code){const m=/^(GLU1|GLS1):(.+)$/.exec(String(code||'').trim().replace(/\s+/g,''));if(!m)return null;
  try{const o=JSON.parse(LZString.decompressFromEncodedURIComponent(m[2]));return o?{kind:m[1],o}:null}catch(e){return null}}
const uniStr=(v,n)=>String(v==null?'':v).replace(/[<>]/g,'').trim().slice(0,n);
function schoolCode(t){return uniEnc('GLS1',{c:t.city,n:t.name,a:t.abbr,c1:t.c1,c2:t.c2,st:t.stadium,b:t.bdg||null,s:t.stad||null,u:Object.fromEntries(UNI_IDS.map(k=>[k,uniArr(uniSet(t,k))])),r:t.uni&&t.uni.rot||null,k:t.uni&&t.uni.ask?1:0})}
function schoolFromCode(o){
  if(!o||typeof o!=='object')return null;const c1=uniHex(o.c1),c2=uniHex(o.c2);if(!c1||!c2||!uniStr(o.c,22))return null;
  const sets={};if(o.u&&typeof o.u==='object')for(const k of UNI_IDS){const s=uniFromArr(o.u[k]);if(s)sets[k]=s}
  return {city:uniStr(o.c,22),name:uniStr(o.n,16)||'Tigers',abbr:uniStr(o.a,4).toUpperCase()||uniStr(o.c,3).toUpperCase(),c1,c2,stadium:uniStr(o.st,30),bdg:bdgClean(o.b),stad:stadClean(o.s),sets,rot:uniRotClean(o.r),ask:!!o.k};
}

/* ---------- badge designer: an original generated mark (shape + letters + stars / stripes) ---------- */
const BDG_SH=[['shield','Shield'],['circle','Circle'],['diamond','Diamond'],['hex','Hexagon']],BDG_DEC=[['none','None'],['stars','Stars'],['stripe','Stripe'],['stripes','Pinstripes'],['ring','Ring']];
function bdgClean(b){if(!b||typeof b!=='object')return null;const o={};
  if(BDG_SH.some(([k])=>k===b.sh))o.sh=b.sh;if(BDG_DEC.some(([k])=>k===b.dec))o.dec=b.dec;if(b.tx!=null)o.tx=uniStr(b.tx,4).toUpperCase().replace(/[^A-Z0-9&]/g,'');
  for(const k of ['bg','rim','fg','dc']){const v=uniHex(b[k]);if(v)o[k]=v}return o}
function bdgOf(t){const b=t.bdg||{},c1=t.c1||'#33415E',c2=t.c2||'#FFFFFF',ink=contrasty(c1,c2)?c2:inkOn(c1);
  return {sh:b.sh||'shield',tx:(b.tx!=null&&b.tx!==''?b.tx:String(t.abbr||'').toUpperCase()).slice(0,4),bg:b.bg||c1,rim:b.rim||c2,fg:b.fg||ink,dec:b.dec||'stars',dc:b.dc||ink}}
/* path of a badge shape in a w × 1.1w box, scaled k around its center */
function bdgPath(g,sh,w,k){const cx=w*.5,cy=w*.55,P=(x,y)=>[cx+(x*w-cx)*k,cy+(y*w-cy)*k];g.beginPath();
  if(sh==='circle'){g.arc(cx,cy,w*.47*k,0,TAU2);return}
  if(sh==='diamond'){for(const [x,y] of [[.5,.03],[.97,.55],[.5,1.07],[.03,.55]])g.lineTo(...P(x,y));g.closePath();return}
  if(sh==='hex'){for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3;g.lineTo(...P(.5+Math.cos(a)*.48,.55+Math.sin(a)*.5))}g.closePath();return}
  g.moveTo(...P(.07,.1));g.quadraticCurveTo(...P(.5,-.01),...P(.93,.1));g.lineTo(...P(.93,.56));g.quadraticCurveTo(...P(.91,.93),...P(.5,1.08));g.quadraticCurveTo(...P(.09,.93),...P(.07,.56));g.closePath();
}
function bdgPaint(g,b,w,txt){
  const sh=b.sh,cy=sh==='shield'?.6:.57;g.save();g.lineJoin='round';
  bdgPath(g,sh,w,1);g.fillStyle=b.rim;g.fill();
  bdgPath(g,sh,w,.84);g.fillStyle=b.bg;g.fill();g.save();g.clip();
  g.fillStyle=b.dc;g.strokeStyle=b.dc;
  if(b.dec==='stars')for(const [x,y] of sh==='shield'?[[.3,.26],[.5,.21],[.7,.26]]:[[.32,.3],[.5,.24],[.68,.3]])starPath(g,x*w,y*w,w*.06);
  else if(b.dec==='stripe'){g.globalAlpha=.9;g.fillRect(w*.44,0,w*.12,w*1.1)}
  else if(b.dec==='stripes'){g.globalAlpha=.85;g.fillRect(w*.27,0,w*.05,w*1.1);g.fillRect(w*.68,0,w*.05,w*1.1)}
  else if(b.dec==='ring'){g.lineWidth=w*.035;bdgPath(g,sh,w,.68);g.stroke()}
  g.globalAlpha=1;
  const gr=g.createLinearGradient(0,0,0,w*.7);gr.addColorStop(0,'rgba(255,255,255,.2)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,w*.6);g.restore();
  const s=txt!=null?txt:b.tx,n=s.length||1;let fs=w*(n<=1?.5:n===2?.42:n===3?.32:.26);g.font=`italic 900 ${fs}px ${FFONT}`;const mw=g.measureText(s).width,mx=w*.64;if(mw>mx){fs*=mx/mw;g.font=`italic 900 ${fs}px ${FFONT}`}
  g.textAlign='center';g.textBaseline='middle';g.lineWidth=fs*.12;g.strokeStyle=lum(b.fg)>.5?shade(b.bg,-.6):'rgba(255,255,255,.9)';
  const y=w*(cy+(b.dec==='stars'?.05:0));if(s){g.strokeText(s,w*.5,y);g.fillStyle=b.fg;g.fillText(s,w*.5,y)}
  g.restore();
}
const BDG_CV=new Map();
/* cached canvas (w × 1.1w) of a team's badge; mono: one or two letters (helmet decal size) */
function bdgCanvas(t,w,mono){const b=bdgOf(t),tx=mono?(b.tx.length>2&&typeof monoOf==='function'?monoOf(t):b.tx.slice(0,2)):b.tx,k=JSON.stringify(b)+w+tx;let cv=BDG_CV.get(k);if(cv)return cv;
  if(BDG_CV.size>48)BDG_CV.clear();cv=document.createElement('canvas');cv.width=w;cv.height=Math.ceil(w*1.1);bdgPaint(cv.getContext('2d'),b,w,tx);BDG_CV.set(k,cv);return cv}
const BDG_URL=new Map();
/* object URL of the badge picture for the HTML badge() (short URLs keep long lists light) */
function bdgURL(t){const k=JSON.stringify(bdgOf(t));let u=BDG_URL.get(k);if(u)return u;
  try{const d=bdgCanvas(t,120).toDataURL('image/png'),bin=atob(d.split(',')[1]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);u=URL.createObjectURL(new Blob([a],{type:'image/png'}))}catch(e){u=bdgCanvas(t,120).toDataURL()}
  if(BDG_URL.size>60){for(const v of BDG_URL.values())if(String(v).startsWith('blob:'))try{URL.revokeObjectURL(v)}catch(_){}BDG_URL.clear()}BDG_URL.set(k,u);return u}

/* ---------- stadium style ---------- */
const STAD_EZ=[['solid','Solid'],['diag','Stripes'],['check','Checker']];
function stadClean(s){if(!s||typeof s!=='object')return null;const o={};for(const k of ['s1','s2','turf']){const v=uniHex(s[k]);if(v)o[k]=v}if(STAD_EZ.some(([k])=>k===s.ez))o.ez=s.ez;if(s.mid===0)o.mid=0;return o}
const stadOf=t=>(t&&t.stad)||{};

/* ---------- preview renderer: a front / back view that turns, plus the in-game helmet in profile ---------- */
const UNI_SKIN='#B98457';
function uniFig(g,U,team,cx,base,s,th,num){
  const co=Math.cos(th),sx=Math.max(.05,Math.abs(co)),back=co<0,gl=lum(U.j)>.8?team.c1:contrasty(U.n,U.j)?U.n:inkOn(U.j);
  const poly=(a,col)=>{g.fillStyle=col;g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fill()};
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)},ell=(x,y,rx,ry,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU2);g.fill()};
  const lp=(P,Q,t)=>[P[0]+(Q[0]-P[0])*t,P[1]+(Q[1]-P[1])*t];
  g.save();g.translate(cx,base);ell(0,0,s*.21,s*.03,'rgba(0,0,0,.3)');g.scale(sx*s,s);
  rect(-.118,-.255,.078,.24,U.k);rect(.04,-.255,.078,.24,U.k);rect(-.118,-.255,.078,.03,shade(U.k,-.18));rect(.04,-.255,.078,.03,shade(U.k,-.18));
  ell(-.08,-.014,.056,.022,'#14161b');ell(.08,-.014,.056,.022,'#14161b');
  poly([-.155,-.5,.155,-.5,.162,-.238,.03,-.238,0,-.34,-.03,-.238,-.162,-.238],U.p);rect(-.155,-.507,.31,.022,shade(U.p,-.3));
  for(let i=0;i<(U.ps|0);i++){const o=.008+i*.02;rect(-.16+o,-.485,.011,.245,U.pc);rect(.149-o,-.485,.011,.245,U.pc)}
  g.lineCap='round';for(const d of [-1,1]){g.strokeStyle=UNI_SKIN;g.lineWidth=.05;g.beginPath();g.moveTo(d*.272,-.66);g.lineTo(d*.292,-.5);g.stroke();ell(d*.294,-.477,.034,.037,gl)}
  for(const d of [-1,1]){const A=[d*.19,-.818],B=[d*.31,-.7],C=[d*.265,-.624],D=[d*.168,-.703];poly([...A,...B,...C,...D],U.jv||U.j);if(U.jy)poly([...A,...lp(A,B,.4),...lp(D,C,.4),...D],U.jy);
    for(let i=0;i<(U.sl|0);i++){const t0=.52+i*.15,t1=t0+.085;poly([...lp(A,B,t0),...lp(A,B,t1),...lp(D,C,t1),...lp(D,C,t0)],U.sc)}}
  poly([-.2,-.818,.2,-.818,.152,-.49,-.152,-.49],U.j);ell(0,-.812,.214,.042,U.j);poly([.07,-.83,.2,-.818,.152,-.49,.06,-.49],'rgba(0,0,0,.12)');
  if(!back){rect(-.036,-.88,.072,.075,UNI_SKIN);poly([-.055,-.836,.055,-.836,0,-.79],U.jc||shade(U.j,-.32))}else rect(-.04,-.875,.08,.06,UNI_SKIN);
  {g.save();g.scale(1/s,1/s);const t=String(num==null?'':num),fs=(back?.2:.14)*s;g.font=`900 ${fs}px ${FFONT}`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=fs*.14;
    g.strokeStyle=U.no||(lum(U.n)>.55?'rgba(0,0,0,.55)':'rgba(255,255,255,.65)');const y=(back?-.665:-.655)*s;g.strokeText(t,0,y);g.fillStyle=U.n;g.fillText(t,0,y);g.restore()}
  g.save();g.beginPath();g.ellipse(0,-.935,.098,.106,0,0,TAU2);g.fillStyle=U.h;g.fill();g.clip();
  const hs=U.hs|0;if(hs===1)rect(-.019,-1.05,.038,.26,U.hc);else if(hs===2){rect(-.036,-1.05,.017,.26,U.hc);rect(.019,-1.05,.017,.26,U.hc)}else if(hs===3){rect(-.013,-1.05,.026,.26,U.hc);rect(-.045,-1.05,.01,.26,U.hc);rect(.035,-1.05,.01,.26,U.hc)}
  if(U.hf==='c'){ell(-.02,-.975,.085,.03,'rgba(255,255,255,.42)');ell(.01,-.875,.09,.024,'rgba(0,0,0,.22)')}
  ell(-.035,-.99,.036,.02,`rgba(255,255,255,${U.hf==='m'?.14:U.hf==='c'?.85:.48})`);rect(-.11,-.86,.22,.04,'rgba(0,0,0,.18)');g.restore();
  if(!back){ell(0,-.893,.052,.05,UNI_SKIN);g.strokeStyle=U.m;g.lineWidth=.012;g.beginPath();g.moveTo(-.066,-.905);g.lineTo(.066,-.905);g.moveTo(-.058,-.872);g.lineTo(.058,-.872);g.moveTo(0,-.93);g.lineTo(0,-.85);g.moveTo(-.066,-.905);g.lineTo(-.05,-.85);g.lineTo(.05,-.85);g.lineTo(.066,-.905);g.stroke()}
  g.restore();
}
function uniHelmetSide(g,U,team,x,y,r,num,e){const sv=ATH.glow;e=e||athMake(team,U,h=>h);ATH.glow='';ATJ.nx=x;ATJ.ny=y;g.lineCap='round';g.lineJoin='round';
  try{athHelmet(g,r/.138,e,UNI_SKIN,team,false,1,num)}finally{ATH.glow=sv}}
/* still picture of a set (thumbnails): front view + helmet */
function uniThumb(cv,team,U,num){if(!cv)return;const dpr=Math.min(3,window.devicePixelRatio||1),w=cv.clientWidth||cv.width,h=cv.clientHeight||cv.height;cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);uniFig(g,U,team,w*.36,h*.95,h*.88,.35,num);uniHelmetSide(g,U,team,w*.76,h*.3,Math.min(w*.17,h*.2),num)}
const uniNum=t=>{const q=(t.roster||[]).filter(p=>p.pos==='QB').sort((a,b)=>(b.ovr||0)-(a.ovr||0))[0];return q&&q.num!=null?q.num:7};

/* ---------- touch controls: swatches + segmented buttons ---------- */
const UNI_PAL=['#FFFFFF','#F1F2F4','#17191F','#6B7280','#C7CCD4','#C9A227','#EDE6D6'];
const SCHOOL_PAL=['#9E1B32','#BA0C2F','#E35205','#F2C230','#FFC72C','#154733','#00843D','#002855','#0033A0','#4B9CD3','#4F2683','#6A1B9A','#5B2C14','#17191F','#FFFFFF','#A2AAAD'];
const uePal=t=>[...new Set([t.c1,t.c2||'#FFFFFF',shade(t.c1,-.45),...UNI_PAL].map(x=>String(x).toUpperCase()))];
function swHTML(f,val,pal,auto,extra){const v=String(val||'').toUpperCase(),has=pal.includes(v),xo=(extra||[]).some(e=>e[2]);
  return `<div class="ue-sw" data-f="${f}" role="group">${auto?`<button data-v="" class="auto" aria-pressed="${!v&&!xo}">${auto}</button>`:''}${(extra||[]).map(([q,l,o])=>`<button data-v="${q}" class="auto" aria-pressed="${!!o}">${l}</button>`).join('')}${pal.map(c=>`<button data-v="${c}" style="--c:${c}" aria-pressed="${c===v}" aria-label="Color ${c}"></button>`).join('')}<label class="cust" style="${v&&!has?'--c:'+v:''}" aria-pressed="${!!v&&!has}" title="Custom color"><input type="color" data-f="${f}" value="${uniHex(v)||'#FFFFFF'}" aria-label="Custom color"></label></div>`}
const segHTML=(f,val,opts,num)=>`<div class="seg ue-seg" data-f="${f}"${num?' data-n="1"':''}>${opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${String(v)===String(val)}">${l}</button>`).join('')}</div>`;
const rowHTML=(l,c)=>`<div class="ue-row"><span class="eyebrow">${l}</span>${c}</div>`;
/* one delegated handler for every swatch row, custom color and segmented control under root; set(field,value) */
function swBind(root,set){
  root.addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b||!root.contains(b))return;const row=b.parentNode;if(!row.classList.contains('ue-sw')&&!row.classList.contains('ue-seg'))return;
    const f=row.dataset.f;let v=b.dataset.v;if(row.dataset.n)v=+v;row.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const cu=row.querySelector('.cust');if(cu){cu.setAttribute('aria-pressed','false');cu.style.removeProperty('--c')}set(f,v)});
  root.addEventListener('input',e=>{const i=e.target;if(!i.matches('input[type=color][data-f]'))return;const v=i.value.toUpperCase(),row=i.closest('.ue-sw');
    if(row){row.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed','false'));const cu=row.querySelector('.cust');cu.setAttribute('aria-pressed','true');cu.style.setProperty('--c',v)}set(i.dataset.f,v)});
}
function copyCode(ta){ta.value=ta.value||'';ta.focus();ta.select();try{navigator.clipboard.writeText(ta.value).then(()=>toast('Code copied'),()=>toast('Select all and copy'))}catch(e){toast('Select all and copy')}}

/* ---------- uniform editor ----------
   seven sets (tabs), the controls in four sections (helmet, jersey, pants, socks & gear), a live 3D turntable of a
   roster player (08u a3StudioNew: drawn on demand — a change, a drag, one slow turn after opening or switching sets;
   the 2D figure when WebGL 2 is missing), the rotation planner (occasion rules + a per-game season plan) and share codes */
const UE={raf:0,t:null,L:null,W:null,cur:'H',rot:null,ask:false,view:'rot',num:7,sig:'',e:null,done:null,sec:'hel',pv:'QB',st:null,yaw:.55,spin:0,rq:0,dt:{},plan:[],mo:null};
const UE_DEC=t=>[['L','Letter'],['N','Number'],['S','Star'],['B','Bolt'],['M','Shield'],...(typeof teamLogoURL==='function'&&teamLogoURL(t)?[['G','Logo']]:[]),['X','None']];
const UE_N=[[0,'None'],[1,'Single'],[2,'Double'],[3,'Triple']];
const UE_SEC=[['hel','Helmet'],['jer','Jersey'],['pan','Pants'],['sox','Socks']];
const uniSetName=k=>(UNI_SETS.find(x=>x[0]===k)||UNI_SETS[0])[1];
function ueCtlHTML(){const t=UE.t,U=UE.W[UE.cur],P=uePal(t),sec=UE.sec,R=rowHTML,S=(k,h,b)=>`<div class="ue-sec" data-s="${k}"${k===sec?'':' hidden'}><div class="h3">${h}</div>${b}</div>`;
  return `<div class="seg ue-stabs" id="ueSec">${UE_SEC.map(([k,l])=>`<button data-k="${k}" aria-pressed="${k===sec}">${l}</button>`).join('')}</div>`
  +S('hel','Helmet',R('Shell',swHTML('h',U.h,P))+R('Finish',segHTML('hf',U.hf,[['g','Gloss'],['m','Matte'],['c','Chrome'],['x','Metallic']]))+R('Facemask',swHTML('m',U.m,P))
    +R('Decal',segHTML('d',U.d,UE_DEC(t)))+R('Decal color',swHTML('dc',U.dc,P))+R('Stripes',segHTML('hs',U.hs,UE_N,1))+R('Stripe color',swHTML('hc',U.hc,P))
    +R('Outer / second stripes',swHTML('hc2',U.hc2,P,'Same'))+R('Stripe edge',swHTML('he',U.he==='X'?'':U.he,P,'Auto',[['X','None',U.he==='X']])))
  +S('jer','Jersey',R('Body',swHTML('j',U.j,P))+R('Sleeves',swHTML('jv',U.jv,P,'Same'))+R('Shoulders',swHTML('jy',U.jy,P,'Same'))+R('Collar',swHTML('jc',U.jc,P,'Auto'))+R('Side panels',swHTML('jp',U.jp,P,'Auto'))
    +R('Numbers',swHTML('n',U.n,P))+R('Number outline',swHTML('no',U.no,P,'Auto'))+R('Number font',segHTML('nf',U.nf||'',[['','Block'],['a','Athletic'],['r','Rounded']]))
    +R('Sleeve stripes',segHTML('sl',U.sl,[[0,'None'],[1,'1'],[2,'2'],[3,'3']],1))+R('Sleeve stripe color',swHTML('sc',U.sc,P)))
  +S('pan','Pants',R('Pants',swHTML('p',U.p,P))+R('Pants stripe',segHTML('ps',U.ps,UE_N,1))+R('Stripe color',swHTML('pc',U.pc,P))+R('Second / outer stripes',swHTML('pc2',U.pc2,P,'Same')))
  +S('sox','Socks, cleats &amp; gloves',R('Socks',swHTML('k',U.k,P))+R('Sock style',segHTML('ks',U.ks|0,[[0,'Solid'],[1,'Striped'],[2,'Stirrups']],1))+R('Sock accent',swHTML('kc',U.kc,P,'Auto'))
    +R('Cleats',swHTML('cl',U.cl,P,'Auto'))+R('Gloves',swHTML('gv',U.gv,P,'Auto'))+'<p class="note">Wristbands, sleeves, pads, towels and visors vary player by player.</p>')
  +`<div class="btns"><button class="btn sm ghost" id="ueReset">Reset ${uniSetName(UE.cur)} to default</button></div>`}
const ueMine=()=>!!(LG&&UE.L===LG&&UE.t&&UE.t.id===LG.user);
function ueRotHTML(){const r=UE.rot,S7=UNI_IDS.map(k=>[k,UNI_SHORT[k]]),opt=[['','Normal'],...S7],me=ueMine();
  return `<div class="card ue-rotc"><div class="h2">Game-day rotation</div>
    ${rowHTML('How to choose',segHTML('ask',UE.ask?1:0,[[0,'Auto by occasion'],[1,'Ask at pregame']],1))}
    ${rowHTML('Home games',segHTML('r:hm',r.hm,S7))}${rowHTML('Road games',segHTML('r:rd',r.rd,S7))}
    ${rowHTML('Rivalry games',segHTML('r:rv',r.rv,opt))}${rowHTML('Night games',segHTML('r:pt',r.pt,opt))}${rowHTML('Homecoming',segHTML('r:hc',r.hc,opt))}${rowHTML('Bowls &amp; playoff',segHTML('r:po',r.po,opt))}
    <p class="note">Bowls and the playoff come first, then rivalry, homecoming and night games, then home or road. ${me?'With "Ask at pregame" the pregame show asks which set to wear. ':''}If both teams would look alike, the road team switches to a set that reads clearly.</p>
    ${me?uePlanHTML():''}</div>`}
/* season plan: every game still to play, its occasions and the set it gets (auto, ask, or a set for that game) */
function uePlanGames(){const u=LG.user,out=[];LG.weeks.forEach((w,wi)=>{for(const g of w.games)if((g.h===u||g.a===u)&&g.hs==null)out.push([g,wi])});return out}
function uePlanHTML(){const gs=uePlanGames();if(!gs.length)return '';const u=UE.t;
  return `<div class="ue-plan"><div class="eyebrow">Season plan</div>${gs.map(([g,wi],i)=>{const o=T(g.h===u.id?g.a:g.h);if(!o)return '';const occ=uniOcc(u,g),pv=UE.plan[i]!=null?UE.plan[i]:g.uni&&UNI_IDS.includes(g.uni)?g.uni:g.uniAsk?'ask':'auto';
    let auto='';try{auto=uniSetName(uniStyle(u,{...uniGameCtx(g),g:{...g,uni:null}}))}catch(e){auto=''}
    return `<div class="ue-pg"><span class="w">${g.post||g.bowl||g.cfp?'Post':'W'+(wi+1)}</span><span class="o"><span>${g.h===u.id||g.neutral?'vs':'at'} <b>${esc(o.abbr)}</b></span>${occ.length?`<small>${occ.join(' · ')}</small>`:''}</span>
      <select data-pg="${i}" aria-label="Uniform against ${esc(o.abbr)}"><option value="auto"${pv==='auto'?' selected':''}>Auto${auto?' · '+auto:''}</option><option value="ask"${pv==='ask'?' selected':''}>Ask at pregame</option>${UNI_SETS.map(([k,l])=>`<option value="${k}"${pv===k?' selected':''}>${l}</option>`).join('')}</select></div>`}).join('')}</div>`}
function uePlanApply(){if(!ueMine()||!UE.plan.length)return;const gs=uePlanGames();UE.plan.forEach((v,i)=>{const g=gs[i]&&gs[i][0];if(!g||v==null)return;delete g.uni;delete g.uniAsk;if(v==='ask')g.uniAsk=1;else if(UNI_IDS.includes(v))g.uni=v});UNI_VER++}
/* the roster player the preview wears the set on (his build, number, skin tone and gear) */
function uePl(t,pos){const sz=(typeof SIZE!=='undefined'&&SIZE[pos])||[74,1,215],ov=p=>typeof ovr==='function'?ovr(p):(p.ovr||0);
  const r=(t&&t.roster||[]).filter(p=>p.pos===pos).sort((a,b)=>ov(b)-ov(a))[0],dn={QB:7,WR:11,OL:77}[pos]||7;
  return r?{id:r.id,pos,ht:r.ht||sz[0],wt:r.wt||sz[2],tone:r.tone|0,num:r.num!=null?r.num:dn}:{id:dn*13+(t?t.id|0:0),pos,ht:sz[0],wt:sz[2],tone:1,num:dn}}
function ueFree(){if(UE.st){try{UE.st.free()}catch(e){}UE.st=null}if(UE.mo){UE.mo.disconnect();UE.mo=null}if(UE.rq)cancelAnimationFrame(UE.rq);UE.rq=0;UE.sig=''}
function ueKick(spin){if(!UE.st)return;if(spin&&UE.view==='rot')UE.spin=performance.now();if(!UE.rq)UE.rq=requestAnimationFrame(ueRender)}
function ueRender(){UE.rq=0;const st=UE.st,cv=$('#uePrev');if(!st)return;if(!cv||!cv.isConnected||$('#modal').hidden){ueFree();return}
  const U=UE.W[UE.cur],t=UE.t,hand=!!(UE.dt[UE.cur+'.d']||t.uni&&t.uni[UE.cur]&&t.uni[UE.cur].d!=null),sig=JSON.stringify(U)+UE.pv+hand;
  if(sig!==UE.sig){UE.sig=sig;try{st.set(0,t,uniAl(Object.assign({},U,{set:UE.cur,dHand:hand})),uePl(t,UE.pv),0)}catch(e){console.warn('uniform preview',e)}}
  let yaw=UE.yaw;if(UE.spin){const k=Math.min(1,(performance.now()-UE.spin)/4200),e=k<.5?2*k*k:1-Math.pow(2-2*k,2)/2;yaw+=A3_TAU*e;if(k>=1)UE.spin=0;else UE.rq=requestAnimationFrame(ueRender)}
  const w=cv.clientWidth|0,h=cv.clientHeight|0;if(!w||!h)return;st.size(w,h);st.draw([yaw],null,true)}
function ueBindDrag(cv){let x0=null;cv.style.touchAction='pan-y';
  cv.addEventListener('pointerdown',e=>{x0=e.clientX;UE.spin=0;try{cv.setPointerCapture(e.pointerId)}catch(_){}});
  cv.addEventListener('pointermove',e=>{if(x0==null)return;UE.yaw+=(e.clientX-x0)*.014;x0=e.clientX;ueKick()});
  const up=()=>{x0=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)}
function openUniEditor(id,done,L){
  L=L||LG;const t=L.teams[id];if(!t)return;ueFree();
  Object.assign(UE,{t,L,cur:'H',view:'rot',sig:'',e:null,done,num:uniNum(t),rot:uniRot(t),ask:!!(t.uni&&t.uni.ask),W:Object.fromEntries(UNI_IDS.map(k=>[k,uniSet(t,k)])),sec:'hel',pv:'QB',yaw:.55,spin:0,dt:{},plan:[]});
  openModal(`<div class="ue" id="ueRoot"><div class="ue-head">${badge(t,'')}<div style="min-width:0"><div class="eyebrow">Uniform editor</div><div class="h2">${esc(teamName(t))}</div></div></div>
    <div class="seg ue-tabs" id="ueSets">${UNI_SETS.map(([k,l])=>`<button data-k="${k}" aria-pressed="${k===UE.cur}">${l}</button>`).join('')}</div>
    <div class="ue-grid"><div class="ue-prev"><canvas id="uePrev" aria-label="Uniform preview"></canvas><div class="ue-pvc"><div class="seg" id="ueView">${[['rot','Turn'],['front','Front'],['back','Back']].map(([k,l])=>`<button data-k="${k}" aria-pressed="${k==='rot'}">${l}</button>`).join('')}</div>
      <div class="seg" id="uePv">${[['QB','QB'],['WR','WR'],['OL','OL']].map(([k,l])=>`<button data-k="${k}" aria-pressed="${k==='QB'}" aria-label="Show on a ${k}">${l}</button>`).join('')}</div></div></div>
      <div class="ue-ctl" id="ueCtl">${ueCtlHTML()}</div></div>
    ${ueRotHTML()}
    <div class="card"><div class="h2">Share codes</div><p class="note">Paste a uniform code or a whole-school code.</p>
      <div class="btns"><button class="btn sm ghost" id="ueCopySet">Copy set code</button><button class="btn sm ghost" id="ueCopyAll">Copy school code</button><button class="btn sm ghost" id="uePaste">Paste a code</button></div>
      <div id="ueShare" hidden><textarea id="ueCode" rows="3" spellcheck="false" placeholder="GLU1:… or GLS1:…"></textarea><div class="btns"><button class="btn sm" id="ueApply">Apply code</button></div><p class="note" id="ueMsg"></p></div></div>
    <div class="btns cta"><button class="btn" id="ueSave">Save uniforms</button><button class="btn ghost" id="ueX">Cancel</button></div></div>`,true);
  const root=$('#ueRoot');
  swBind(root,(f,v)=>{if(f==='ask'){UE.ask=!!v;return}if(f.startsWith('r:')){UE.rot[f.slice(2)]=v;return}if(f==='d')UE.dt[UE.cur+'.d']=1;UE.W[UE.cur][f]=v;ueKick()});
  root.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('select[data-pg]');if(s)UE.plan[+s.dataset.pg]=s.value});
  const tabs=(sel,k,fn)=>$(sel).querySelectorAll('button').forEach(b=>b.onclick=()=>{$(sel).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));fn(b.dataset[k])});
  const ctl=()=>{$('#ueCtl').innerHTML=ueCtlHTML();on('ueReset',()=>{UE.W[UE.cur]=uniGen(UE.t)[UE.cur];delete UE.dt[UE.cur+'.d'];ctl();ueKick()});
    tabs('#ueSec','k',k=>{UE.sec=k;$('#ueCtl').querySelectorAll('.ue-sec').forEach(x=>x.hidden=x.dataset.s!==k)})};ctl();
  tabs('#ueSets','k',k=>{UE.cur=k;ctl();ueKick(1)});
  tabs('#ueView','k',k=>{UE.view=k;UE.spin=0;if(k!=='rot')UE.yaw=k==='front'?0:Math.PI;ueKick(1)});tabs('#uePv','k',k=>{UE.pv=k;ueKick()});
  const share=(code,msg)=>{$('#ueShare').hidden=false;const ta=$('#ueCode');ta.value=code||'';$('#ueMsg').textContent=msg||'';if(code)copyCode(ta);else ta.focus()};
  on('ueCopySet',()=>share(uniEnc('GLU1',uniArr(UE.W[UE.cur])),uniSetName(UE.cur)+' set code. Copy it and paste it into any team’s uniform editor.'));
  on('ueCopyAll',()=>{const tmp={...UE.t};uniCommit(tmp,UE.W,UE.rot,UE.ask,UE.dt);share(schoolCode(tmp),'School code: paste it in Create a school (League tab or a new dynasty).')});
  on('uePaste',()=>share('','Paste a set code (GLU1:) or a school code (GLS1:), then Apply.'));
  on('ueApply',()=>{const r=uniDec($('#ueCode').value);if(!r){$('#ueMsg').textContent='That code could not be read.';return}
    if(r.kind==='GLU1'){const s=uniFromArr(r.o);if(!s){$('#ueMsg').textContent='That set code is empty.';return}Object.assign(UE.W[UE.cur],s);toast('Set applied to '+uniSetName(UE.cur))}
    else{const sc=schoolFromCode(r.o);if(!sc){$('#ueMsg').textContent='That school code could not be read.';return}for(const k of UNI_IDS)if(sc.sets[k])Object.assign(UE.W[k],sc.sets[k]);Object.assign(UE.rot,sc.rot);UE.ask=sc.ask;$('.ue-rotc').outerHTML=ueRotHTML();toast('Uniforms from '+sc.city+' applied')}
    ctl();ueKick()});
  on('ueSave',()=>{uniCommit(UE.t,UE.W,UE.rot,UE.ask,UE.dt);uePlanApply();ueFree();closeModal();if(UE.L===LG&&typeof saveNow==='function')saveNow();toast('Uniforms saved');UE.done&&UE.done()});
  on('ueX',()=>{ueFree();closeModal();UE.done&&UE.done()});
  const cv=$('#uePrev'),fit=()=>{const tall=innerHeight>innerWidth,ar=tall?.62:.74,maxH=Math.max(150,innerHeight*(tall?.3:.42)),w=Math.round(Math.max(180,Math.min(cv.parentNode.clientWidth-16||300,380,maxH/ar))),h=Math.round(w*ar),dpr=Math.min(3,window.devicePixelRatio||1);cv.style.width=w+'px';cv.style.height=h+'px';cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cv._dpr=dpr};
  fit();cancelAnimationFrame(UE.raf);UE.raf=0;
  UE.st=!window.__QA2D__&&typeof a3StudioNew==='function'?a3StudioNew(cv):null;
  if(UE.st){ueBindDrag(cv);UE.st.onLogo=()=>ueKick();UE.mo=new MutationObserver(()=>{if(!cv.isConnected||$('#modal').hidden)ueFree()});UE.mo.observe($('#modal'),{attributes:true,attributeFilter:['hidden'],childList:true});ueKick(1);return}
  const loop=now=>{if(!cv.isConnected||$('#modal').hidden){UE.raf=0;return}ueDraw(cv,now);UE.raf=requestAnimationFrame(loop)};UE.raf=requestAnimationFrame(loop);
}
/* 2D fallback preview (no WebGL 2): the turning figure + the helmet in profile */
function ueDraw(cv,now){
  const g=cv.getContext('2d'),dpr=cv._dpr||1,w=cv.width/dpr,h=cv.height/dpr,t=UE.t,U=UE.W[UE.cur],sig=JSON.stringify(U);
  if(UE.sig!==sig){UE.sig=sig;UE.e=athMake(t,U,x=>x)}
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  const th=UE.view==='front'?0:UE.view==='back'?Math.PI:now/1150;
  uniFig(g,U,t,w*.33,h*.95,h*.86,th,UE.num);
  uniHelmetSide(g,U,t,w*.75,h*.4,Math.min(w*.16,h*.24),UE.num,UE.e);
  g.font=`700 11px ${FFONT}`;g.textAlign='center';g.fillStyle='rgba(220,230,245,.6)';g.fillText(uniSetName(UE.cur).toUpperCase()+' · '+({m:'MATTE',g:'GLOSS',c:'CHROME',x:'METALLIC'}[U.hf]||''),w*.75,h*.74);
}

/* ---------- school builder: create a school or edit one (name, colors, badge, stadium, league slot) ---------- */
const SB={st:null,L:null,t:null,mode:'edit'};
function sbTeam(){const s=SB.st,b=SB.t;return {...(b||{}),id:b?b.id:997,city:s.city||'Your School',name:s.name||'Mascots',abbr:(s.abbr||s.city.slice(0,3)||'YOU').toUpperCase(),c1:s.c1,c2:s.c2,bdg:s.bdg||{},stad:s.stad,stadium:s.stadium,logo:'',logoDark:''}}
function sbHTML(){
  const s=SB.st,create=SB.mode==='create',L=SB.L,tm=sbTeam(),b=bdgOf(tm),P=uePal(tm),st=s.stad||{};
  const confs=L.confs.map((c,i)=>c.ind?'':`<option value="${i}" ${i===s.conf?'selected':''}>${esc(c.name)} · ${c.div}</option>`).join('');
  const reps=create?L.teams.filter(x=>x.conf===s.conf&&!(LG&&L===LG&&x.id===L.user)).sort((a,b)=>qOf(a)-qOf(b)).map(x=>`<option value="${x.id}" ${x.id===s.rep?'selected':''}>${esc(teamName(x))}</option>`).join(''):'';
  return `<div class="sb" id="sbRoot"><div class="eyebrow">${create?'Build from scratch':'Edit school'}</div><div class="h2">${create?'Create a school':esc(teamName(SB.t))}</div>
    <div class="sb-top"><canvas id="sbBadge" width="120" height="132" aria-label="Badge preview"></canvas><div class="sb-id">
      <div class="field-row"><label for="sbCity">School</label><input type="text" id="sbCity" data-k="city" maxlength="22" value="${esc(s.city)}" placeholder="Riverside State"></div>
      <div class="field-row"><label for="sbName">Mascot</label><input type="text" id="sbName" data-k="name" maxlength="16" value="${esc(s.name)}" placeholder="Thunder"></div>
      <div class="colors"><div class="field-row"><label for="sbAbbr">Abbreviation</label><input type="text" id="sbAbbr" data-k="abbr" maxlength="4" value="${esc(s.abbr)}" placeholder="RSU" style="text-transform:uppercase;width:92px"></div>
      <div class="field-row" style="flex:1;min-width:150px"><label for="sbStad">Stadium</label><input type="text" id="sbStad" data-k="stadium" maxlength="30" value="${esc(s.stadium)}" placeholder="Riverside Stadium"></div></div></div></div>
    <div class="card"><div class="h2">Colors</div>${rowHTML('Primary',swHTML('t:c1',s.c1,SCHOOL_PAL))}${rowHTML('Secondary',swHTML('t:c2',s.c2,SCHOOL_PAL))}</div>
    <div class="card"><div class="h2">Badge</div><p class="note">Shows on every schedule and team page, at midfield and on Shield helmets.</p>
      ${rowHTML('Shape',segHTML('b:sh',b.sh,BDG_SH))}<div class="ue-row"><span class="eyebrow">Letters</span><input type="text" id="sbTx" maxlength="4" value="${esc(s.bdg&&s.bdg.tx!=null?s.bdg.tx:'')}" placeholder="${esc(tm.abbr)}" style="text-transform:uppercase;max-width:140px"></div>
      ${rowHTML('Background',swHTML('b:bg',b.bg,P))}${rowHTML('Rim',swHTML('b:rim',b.rim,P))}${rowHTML('Letters color',swHTML('b:fg',b.fg,P))}${rowHTML('Decoration',segHTML('b:dec',b.dec,BDG_DEC))}${rowHTML('Decoration color',swHTML('b:dc',b.dc,P))}
      ${!create&&s.bdg?'<div class="btns"><button class="btn sm ghost" id="sbClassic">Use the classic badge</button></div>':''}</div>
    <div class="card"><div class="h2">Stadium</div><canvas id="sbField" aria-label="Field preview"></canvas>
      ${rowHTML('Seats',swHTML('s:s1',st.s1||'',P,'Auto'))}${rowHTML('Seat accent',swHTML('s:s2',st.s2||'',P,'Auto'))}${rowHTML('End zones',segHTML('s:ez',st.ez||'solid',STAD_EZ))}
      ${rowHTML('Turf',swHTML('s:turf',st.turf||'',['#3A8A3D','#1D4FB0','#B3262D','#6D6F76','#1B8F8C','#4F2D7F','#2B2D33'],'Natural'))}${rowHTML('Midfield badge',segHTML('s:mid',st.mid===0?0:1,[[1,'On'],[0,'Off']],1))}</div>
    ${create?`<div class="card"><div class="h2">Join the league</div><div class="field-row"><label for="sbConf">Conference</label><select id="sbConf">${confs}</select></div>
      <div class="field-row"><label for="sbRep">Takes the place of</label><select id="sbRep">${reps}</select></div>
      ${LG&&L===LG?`${rowHTML('Roster',segHTML('x:keep',s.keep?1:0,[[1,'Keep their players'],[0,'New 1-star roster']],1))}<p class="note">Your school takes over that team’s schedule and record.</p>`:'<p class="note">Your school starts at one-star prestige with a thin roster.</p>'}</div>`:''}
    <div class="card"><div class="h2">Share</div><p class="note">${create?'Paste a school code (GLS1:) to start from someone else’s design.':'Copy a school code to rebuild this look in another dynasty.'}</p>
      <div class="btns">${create?'':'<button class="btn sm ghost" id="sbCopy">Copy school code</button>'}<button class="btn sm ghost" id="sbPaste">Paste a school code</button></div>
      <div id="sbShare" hidden><textarea id="sbCode" rows="3" spellcheck="false" placeholder="GLS1:…"></textarea><div class="btns"><button class="btn sm" id="sbApply">Apply code</button></div></div></div>
    <p class="note" id="sbErr"></p>
    <div class="btns cta"><button class="btn" id="sbGo">${create?(LG&&L===LG?'Add to league':'Create &amp; coach'):'Save'}</button>${!create&&L===LG?'<button class="btn ghost" id="sbUni">Uniforms</button>':''}<button class="btn ghost" id="sbX">Cancel</button></div></div>`;
}
function sbDraw(){
  const tm=sbTeam(),cb=$('#sbBadge');if(cb){const g=cb.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,120,132);bdgPaint(g,bdgOf(tm),120)}
  const cf=$('#sbField');if(!cf)return;const w=Math.max(220,cf.parentNode.clientWidth-2||300),h=Math.round(w*.3),dpr=Math.min(3,window.devicePixelRatio||1);if(cf.width!==Math.round(w*dpr)){cf.style.width=w+'px';cf.style.height=h+'px';cf.width=Math.round(w*dpr);cf.height=Math.round(h*dpr)}
  const g=cf.getContext('2d'),st=tm.stad||{},seat=h*.2,fy=seat+2,fh=h-fy,ez=w*.09,turf=st.turf||'#3A8A3D';g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  for(let i=0;i<20;i++){g.fillStyle=i%2?(st.s2||(lum(tm.c2)>.8?'#555b66':shade(tm.c2,-.45))):(st.s1||shade(tm.c1,-.5));g.fillRect(i*w/20,0,w/20+1,seat)}
  for(let i=0;i<20;i++){g.fillStyle=i%2?shade(turf,-.1):turf;g.fillRect(ez+i*(w-2*ez)/20,fy,(w-2*ez)/20+1,fh)}
  for(const x of [0,w-ez]){g.fillStyle=tm.c1;g.fillRect(x,fy,ez,fh);const lt=contrasty(tm.c1,tm.c2)?tm.c2:inkOn(tm.c1);g.save();g.beginPath();g.rect(x,fy,ez,fh);g.clip();
    if(st.ez==='check'){g.fillStyle=lt;for(let i=0;i<3;i++)for(let j=0;j<8;j++)if((i+j)%2)g.fillRect(x+i*ez/3,fy+j*fh/8,ez/3,fh/8)}
    else if(st.ez==='diag'){g.fillStyle=shade(tm.c1,-.25);for(let k=-fh;k<fh*2;k+=fh/6){g.beginPath();g.moveTo(x,fy+k);g.lineTo(x+ez,fy+k-ez*.6);g.lineTo(x+ez,fy+k-ez*.6+fh/14);g.lineTo(x,fy+k+fh/14);g.fill()}}
    g.translate(x+ez/2,fy+fh/2);g.rotate(x?Math.PI/2:-Math.PI/2);g.font=`italic 900 ${Math.min(ez*.7,fh*.9/Math.max(4,tm.city.length)*1.5)}px ${FFONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=lt;g.fillText(tm.city.toUpperCase(),0,0);g.restore()}
  g.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<=10;i++)g.fillRect(ez+i*(w-2*ez)/10-.5,fy,1,fh);
  if(st.mid!==0){const bh=fh*.62,bw=bh/1.1;g.drawImage(bdgCanvas(tm,128),w/2-bw/2,fy+fh/2-bh/2,bw,bh)}
}
function openSchoolBuilder(o){
  const L=o.L||LG,t=o.id!=null?L.teams[o.id]:null,create=o.mode==='create';
  const conf0=create?(t?t.conf:L.confs.findIndex(c=>!c.ind)):0;
  SB.L=L;SB.t=t;SB.mode=create?'create':'edit';
  SB.st=create?{city:'',name:'',abbr:'',stadium:'',c1:'#6A1B9A',c2:'#F2C230',bdg:{},stad:{},conf:conf0,rep:null,keep:1,sets:null,rot:null,ask:false}
    :{city:t.city,name:t.name,abbr:t.abbr,stadium:t.stadium||'',c1:String(t.c1).toUpperCase(),c2:String(t.c2).toUpperCase(),bdg:t.bdg?{...t.bdg}:null,stad:{...(t.stad||{})},sets:null,rot:null,ask:false};
  const repFor=()=>{const c=L.teams.filter(x=>x.conf===SB.st.conf&&!(LG&&L===LG&&x.id===L.user)).sort((a,b)=>qOf(a)-qOf(b))[0];SB.st.rep=c?c.id:null};if(create)repFor();
  const render=()=>{const y=$('#modal').scrollTop;openModal(sbHTML(),true);$('#modal').scrollTop=y;bind();sbDraw()};
  const bind=()=>{
    const root=$('#sbRoot'),s=SB.st;
    swBind(root,(f,v)=>{const [ns,k]=f.split(':');if(ns==='t'){s[k]=v;sbDraw();return}if(ns==='b'){(s.bdg||(s.bdg={}))[k]=v;sbDraw();return}
      if(ns==='s'){if(v===''||(k==='mid'&&v===1))delete s.stad[k];else s.stad[k]=v;sbDraw();return}if(ns==='x')s[k]=v});
    root.querySelectorAll('input[type=text][data-k]').forEach(i=>i.oninput=()=>{s[i.dataset.k]=i.value;sbDraw()});
    const tx=$('#sbTx');tx.oninput=()=>{(s.bdg||(s.bdg={})).tx=tx.value.toUpperCase().replace(/[^A-Z0-9&]/g,'').slice(0,4);if(!s.bdg.tx)delete s.bdg.tx;sbDraw()};
    on('sbClassic',()=>{s.bdg=null;render()});
    const cs=$('#sbConf');if(cs)cs.onchange=()=>{s.conf=+cs.value;repFor();render()};const rs=$('#sbRep');if(rs)rs.onchange=()=>{s.rep=+rs.value};
    on('sbCopy',()=>{$('#sbShare').hidden=false;const ta=$('#sbCode');const tmp={...t,...sbApplyTo({...t})};ta.value=schoolCode(tmp);copyCode(ta)});
    on('sbPaste',()=>{$('#sbShare').hidden=false;$('#sbCode').value='';$('#sbCode').focus()});
    on('sbApply',()=>{const r=uniDec($('#sbCode').value),sc=r&&r.kind==='GLS1'?schoolFromCode(r.o):null;if(!sc){$('#sbErr').textContent='That school code could not be read.';return}
      Object.assign(s,{city:sc.city,name:sc.name,abbr:sc.abbr,c1:sc.c1,c2:sc.c2,stadium:sc.stadium||s.stadium,bdg:sc.bdg||{},stad:sc.stad||{},sets:sc.sets,rot:sc.rot,ask:sc.ask});toast(sc.city+' loaded');render()});
    on('sbX',()=>{closeModal();o.done&&o.done()});
    on('sbUni',()=>{closeModal();openUniEditor(t.id,o.done,L)});
    on('sbGo',()=>{const city=s.city.trim(),name=s.name.trim();if(!city||!name){$('#sbErr').textContent='Give your school a name and a mascot.';return}
      if(create)sbCreate(o);else{sbApplyTo(t);UNI_VER++;closeModal();if(L===LG&&typeof saveNow==='function')saveNow();if(LG&&t.id===LG.user&&L===LG)applyTeamTheme(t);o.done&&o.done()}});
  };
  render();
}
/* write the builder's identity, badge and stadium onto team x (returns x) */
function sbApplyTo(x){const s=SB.st,city=s.city.trim()||x.city,ab=(s.abbr.trim()||city.replace(/[^A-Za-z]/g,'').slice(0,3)).toUpperCase().slice(0,4);
  Object.assign(x,{city,name:s.name.trim()||x.name,abbr:ab,c1:s.c1,c2:s.c2,stadium:s.stadium.trim()||x.stadium||city+' Stadium'});
  if(s.bdg)x.bdg=bdgClean(s.bdg)||{};else delete x.bdg;const st=stadClean(s.stad);if(st&&Object.keys(st).length)x.stad=st;else delete x.stad;
  if(s.sets){const all=Object.fromEntries(UNI_IDS.map(k=>[k,Object.assign(uniSet(x,k),s.sets[k]||{})]));uniCommit(x,all,Object.assign({},UNI_ROT0,s.rot||{}),s.ask)}
  return x}
function sbCreate(o){
  const s=SB.st,L=SB.L,slotT=L.teams[s.rep];if(!slotT){$('#sbErr').textContent='Pick a team to replace.';return}
  const inDyn=!!(LG&&L===LG),conf=slotT.conf,keep=inDyn&&s.keep;
  if(slotT.rival!=null){const r=L.teams[slotT.rival],tro=slotT.trophy;if(r&&r.rival===slotT.id){r.rival=null;r.trophy=''}slotT.rival=null;slotT.trophy='';
    /* games still to play stop being trophy games (finished ones keep their history) */
    if(inDyn)for(const w of L.weeks)for(const g of w.games)if(g.hs==null&&g.rival&&(g.h===slotT.id||g.a===slotT.id)){g.rival=false;if(g.tag===tro)g.tag=null}}
  delete slotT.logo;delete slotT.logoDark;delete slotT.uni;
  if(!keep){const fresh=genTeam(slotT.id,s.city.trim(),s.name.trim(),s.c1,1,conf,{exact:true,div:slotT.div,q:slotT.div==='FCS'?1.2:1.7});Object.assign(slotT,{prestige:1,q:fresh.q,roster:fresh.roster,cap:22000});if(inDyn)for(const p of slotT.roster)p.ss=newSS()}
  sbApplyTo(slotT);slotT.custom=1;UNI_VER++;invalidate();
  if(inDyn){try{updateRankings(L)}catch(e){console.error(e)}closeModal();saveNow&&saveNow();toast(teamName(slotT)+' joins '+confName(conf));o.done&&o.done();return}
  resetRecords(L);buildSchedule(L);updateRankings(L);startDynasty(slotT.id);
}

/* ---------- hub pieces ---------- */
/* Program tab card: thumbnails of the sets + buttons */
function uniCardHTML(t){return `<div class="card uni-card"><div class="setrow"><div class="h2">Uniforms &amp; school</div><div class="btns" style="flex:0 1 auto"><button class="btn sm" id="uniOpen">Uniform editor</button><button class="btn sm ghost" id="uniSchool">School &amp; badge</button></div></div>
  <div class="uni-thumbs">${UNI_SETS.map(([k,l])=>`<button class="uni-th" data-k="${k}"><canvas data-k="${k}"></canvas><small>${l}</small></button>`).join('')}</div>
  <p class="note">${t.uni&&t.uni.ask?'You pick a set in the pregame show before each game.':'Sets rotate by occasion: home, road, rivalry, night, homecoming and postseason rules and a game-by-game plan live in the editor.'}</p></div>`}
function bindUniCard(){const t=T(LG.user),re=()=>{showHub('program')};
  on('uniOpen',()=>openUniEditor(t.id,re));on('uniSchool',()=>openEditor(t.id,re));
  document.querySelectorAll('.uni-th').forEach(b=>{b.onclick=()=>{openUniEditor(t.id,re);const s=b.dataset.k;const x=document.querySelector(`#ueSets [data-k="${s}"]`);if(x)x.click()};uniThumb(b.querySelector('canvas'),t,uniSet(t,b.dataset.k),uniNum(t))});
}
/* ---------- occasions: rivalry, night, homecoming, bowls & playoff ---------- */
/* homecoming: the middle regular-season home game that is not the rivalry game (stable for the season) */
const UNI_HC=new WeakMap();
function uniHCGame(L,t){if(!L||!L.weeks||!t)return null;let m=UNI_HC.get(L.weeks);if(!m)UNI_HC.set(L.weeks,m=new Map());if(m.has(t.id))return m.get(t.id);
  const hs=[];for(const w of L.weeks)for(const g of w.games)if(g.h===t.id&&!g.neutral&&!g.post&&!g.bowl&&!g.cfp&&!g.ccg&&!g.fcsp)hs.push(g);
  const pool=hs.filter(g=>!g.rival),q=pool.length?pool:hs,g=q.length?q[Math.min(q.length-1,Math.floor(q.length/2))]:null;m.set(t.id,g);return g}
/* by content too: the planner and the pregame card pass copies of the game ({...g,uni:null}) */
const uniIsHC=(t,g)=>{if(!(t&&g&&typeof LG!=='undefined'&&LG&&g.h===t.id)||g.post||g.bowl||g.cfp||g.ccg||g.fcsp)return false;const h=uniHCGame(LG,t);return !!h&&(h===g||h.a===g.a&&!!h.neutral===!!g.neutral)};
function uniOcc(t,g){const o=[];if(!g)return o;if(g.bowl||g.cfp||g.fcsp||g.ccg)o.push(g.cfp||g.fcsp?'Playoff':g.ccg?'Title game':'Bowl');if(g.rival)o.push('Rivalry');if(uniIsHC(t,g))o.push('Homecoming');if(g.slot==='Primetime')o.push('Night');return o}
/* the rotation (10-features uniStyle) learns homecoming: after bowls and rivalry, before night games and home / road */
if(typeof uniStyle==='function'){const base=uniStyle;uniStyle=function(team,x){x=x||uniCtxS();const g=x&&x.g;
  if(g&&team&&typeof LG!=='undefined'&&LG){const u=team.id===LG.user&&(team===x.a||team===x.b);
    if(!(u&&g.uni&&UNI_IDS.includes(g.uni))&&!(u&&UNI_LEGACY[LG.settings.uniform])){const r=uniRot(team);
      if(r.hc&&!((g.bowl||g.cfp||g.fcsp||g.ccg)&&r.po)&&!(g.rival&&r.rv)&&uniIsHC(team,g))return r.hc}}
  return base(team,x)}}
/* pregame: the set this game (uniStyle with a game context) and the opponent's after the clash check */
function uniGameCtx(g){const u=T(LG.user),o=T(g.h===LG.user?g.a:g.h);const host=g.neutral?u:(g.h===LG.user?u:o);return {g,a:u,b:o,host,slot:g.slot||'Afternoon'}}
const uniAsk=(u,g)=>!!(u.uni&&u.uni.ask||g&&g.uniAsk);
function uniPregameHTML(g){const u=T(LG.user),ask=uniAsk(u,g),x=uniGameCtx(g),cur=g.uni&&UNI_IDS.includes(g.uni)?g.uni:(ask?uniStyle(u,{...x,g:{...g,uni:null}}):'auto'),occ=uniOcc(u,g);
  const opts=ask?UNI_SETS.map(([k])=>[k,UNI_SHORT[k]]):[['auto','Auto'],...UNI_SETS.map(([k])=>[k,UNI_SHORT[k]])];
  return `<div class="card pg-uni"><div class="setrow"><span class="eyebrow">Uniform${ask?' · pick one for this game':''}${occ.length?' · '+occ.join(' · '):''}</span><div class="seg" id="uniSeg">${opts.map(([k,l])=>`<button data-v="${k}" aria-pressed="${cur===k}">${l}</button>`).join('')}</div></div>
    <div class="pg-unis"><figure><canvas id="pgUniU"></canvas><figcaption>${esc(u.abbr)}</figcaption></figure><span class="vs">VS</span><figure><canvas id="pgUniO"></canvas><figcaption>${esc(x.b.abbr)}</figcaption></figure></div></div>`}
function bindPregameUni(g){const u=T(LG.user),ask=uniAsk(u,g);
  if(ask&&!g.uni){const x=uniGameCtx(g);g.uni=uniStyle(u,{...x,g:{...g,uni:null}})}
  const draw=()=>{const x=uniGameCtx(g);uniThumb($('#pgUniU'),u,uniColors(u,x),uniNum(u));uniThumb($('#pgUniO'),x.b,uniColors(x.b,x),uniNum(x.b))};
  document.querySelectorAll('#uniSeg button').forEach(b=>b.onclick=()=>{const v=b.dataset.v;g.uni=v==='auto'?null:v;if(!g.uni)delete g.uni;LG.settings.uniform='auto';UNI_VER++;
    document.querySelectorAll('#uniSeg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();saveNow()});
  draw();
}
/* ---------- pregame uniform reveal (08b BC.pregame) ----------
   a short, skippable turntable of both teams' sets for this game (visitor left, host right) with a lower third that says
   what each team wears ("Georgia wears red helmets · black jerseys"); ~4 s, tap to skip, Settings › Uniform reveal */
const UNI_CN=[['#FFFFFF','white'],['#F1F2F4','white'],['#17191F','black'],['#2B2D33','black'],['#6B7280','gray'],['#A2AAAD','silver'],['#C7CCD4','silver'],['#E3E4E6','silver'],['#C9A227','gold'],['#B3995D','old gold'],['#FFC72C','gold'],
  ['#EDE6D6','cream'],['#9E1B32','crimson'],['#BA0C2F','red'],['#E31837','red'],['#7A0019','maroon'],['#500000','maroon'],['#E35205','orange'],['#FF8200','orange'],['#F2C230','yellow'],['#154733','green'],['#00843D','green'],
  ['#002855','navy'],['#0C2340','navy'],['#0033A0','royal blue'],['#4B9CD3','light blue'],['#4F2683','purple'],['#6A1B9A','purple'],['#5B2C14','brown'],['#0B6E8A','teal']];
function uniCName(h){let b='',d=9;for(const [c,n] of UNI_CN){const q=uniDist(h,c);if(q<d){d=q;b=n}}return b}
function uniDesc(t,U){const fin={c:'chrome ',x:'metallic ',m:'matte '}[U.hf]||'',hn=uniCName(U.h),jn=uniCName(U.j),pn=uniCName(U.p);
  return `${t.city} wears ${fin}${hn} helmets · ${jn} jerseys${pn!==jn?' · '+pn+' pants':''}`}
function uniReveal(){
  const box=$('#studio');if(!S.home||!S.away||!box||box.hidden||LG&&LG.settings&&LG.settings.uniReveal===false)return;
  const old=$('#uniRev');if(old)old.remove();
  const x=uniCtxS(),host=x.host||S.home,two=[host===S.home?S.away:S.home,host],UU=two.map(t=>uniColors(t,x)),pls=two.map(t=>uePl(t,'QB'));
  const el=document.createElement('div');el.className='urv';el.id='uniRev';el.setAttribute('role','dialog');el.setAttribute('aria-label','Uniform reveal');
  el.innerHTML=`<div class="urv-tag">Uniform reveal</div><canvas aria-hidden="true"></canvas>
    <div class="urv-lt">${two.map((t,i)=>`<div class="urv-row" style="--c:${t.c1}">${typeof tvLogo==='function'?tvLogo(t,'xs'):''}<span><em>${esc(uniSetName(UU[i].set||'H'))}</em>${esc(uniDesc(t,UU[i]))}</span></div>`).join('')}</div>
    <button class="btn sm ghost urv-skip" type="button">Skip</button>`;
  box.appendChild(el);const cv=el.querySelector('canvas');
  let st=null;if(!window.__QA2D__&&typeof a3StudioNew==='function'){st=a3StudioNew(cv);if(st)try{two.forEach((t,i)=>st.set(i,t,UU[i],pls[i],i?1.02:-1.02,{k:.6}))}catch(e){console.warn('uniform reveal',e)}}
  const t0=performance.now(),D=4300;let raf=0,done=false;
  const end=()=>{if(done)return;done=true;cancelAnimationFrame(raf);el.classList.add('out');setTimeout(()=>{if(st)st.free();el.remove()},300)};
  el.onclick=end;
  const frame=now=>{if(done)return;if(!el.isConnected||box.hidden){end();return}const k=(now-t0)/D;if(k>=1){end();return}
    const w=cv.clientWidth|0,h=cv.clientHeight|0,sp=-1.1+k*A3_TAU*.75;
    if(st&&w&&h){st.size(w,h);st.draw([sp+.5,-sp-.5],[0,1.1,6.9-k*.6,1.04])}
    else if(w&&h){const dpr=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}const g=cv.getContext('2d');
      if(g){g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);two.forEach((t,i)=>uniFig(g,UU[i],t,w*(i?.66:.34),h*.95,h*.86,(i?-sp:sp)+.4,pls[i].num))}}
    raf=requestAnimationFrame(frame)};
  raf=requestAnimationFrame(frame)}
