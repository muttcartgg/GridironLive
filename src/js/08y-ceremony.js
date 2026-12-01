/* =========================================================
   08y · Ceremonies (step 4B): the 3D shows around a game, and bowl / playoff presentation
     cerStart(show)   a show owns the 3D camera while it runs (g3Camera is wrapped), hides the line-of-scrimmage
                      overlays, may swap the actors list P for its own figures (restored at the end) and puts a DOM
                      overlay over the picture (lower third, Skip). Tap anywhere or Skip ends it. Show time follows the
                      3D frame clock (a stalled frame does not eat into it); with nothing drawing (paused, a QA driver,
                      a hidden page) a show gives up after 2.5 s without a frame, so it can never hold the game up.
     Shows: the team entrance after the opening flyover (08y-entrance), the halftime band (08y-band) and, after a bowl
     or playoff game, the trophy presentation (here): a stage in the winner's colours, a 3D trophy (the national
     championship has its own), confetti and the game's MVP with his stat line.
     Field paint: bowl games carry the bowl's name in both end zones and a badge at midfield (sponsor names are swapped
     for the host city: nothing trademarked is painted); playoff games get playoff branding, the title game its own.
   Settings › Broadcast: Team entrances, Halftime band, Trophy presentations. Nothing runs while simming or in 2D.
   ========================================================= */
const CER={on:null,ov:null};
function cerOK(key){return !!(typeof G3!=='undefined'&&G3.ok!==false&&G3.R&&typeof THREE!=='undefined'&&!window.__QA2D__&&typeof is3D==='function'&&is3D()&&LG&&LG.settings&&LG.settings[key]!==false&&!S.ff&&!S.simmed&&!document.hidden)}
const cerRng=seed=>{let a=(seed>>>0)||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const cerEase=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const cerLerp=(a,b,k)=>a+(b-a)*k;
/* the colour that reads on c (a team's second colour when it contrasts, else white or ink) */
const cerOn=(c,c2)=>c2&&contrasty(c,c2)?c2:inkOn(c);
function cerOverlay(){let e=document.getElementById('cerOv');if(e)return e;e=document.createElement('div');e.id='cerOv';e.hidden=true;e.setAttribute('aria-live','polite');
  e.innerHTML='<div class="cer-body"></div><button class="cer-skip" type="button">Skip<i aria-hidden="true">›</i></button>';document.getElementById('app').appendChild(e);
  e.querySelector('.cer-skip').addEventListener('click',ev=>{ev.stopPropagation();cerEnd()});return e}
/* ---------- the runner ---------- */
function cerStart(sh){
  if(CER.on)cerEnd(true);
  sh.t=0;sh.f=0;sh.done=false;sh.objs=[];sh.own=[];
  try{sh.grp=new THREE.Group();sh.grp.name='cer-'+sh.kind;G3.scene.add(sh.grp);if(sh.build)sh.build(sh)}catch(e){console.warn('show '+sh.kind,e);cerFree(sh);if(sh.cb)sh.cb();return false}
  sh.p0=P;if(sh.P)P=sh.P;
  cerClean();
  CER.on=sh;document.documentElement.dataset.est='cer';
  const ov=cerOverlay();ov.className='k-'+sh.kind;ov.querySelector('.cer-body').innerHTML=sh.html||'';ov.hidden=false;void ov.offsetWidth;ov.classList.add('on');
  sh.wall=performance.now();sh.fc=-1;const chk=()=>{if(CER.on!==sh)return;if(sh.f===sh.fc)return cerEnd();sh.fc=sh.f;sh.to=setTimeout(chk,2500)};sh.to=setTimeout(chk,2500);   /* no frame at all for 2.5 s: nobody is watching */sh.to2=setTimeout(()=>{if(CER.on===sh)cerEnd()},(sh.dur+10)*1000);
  return true}
function cerFree(sh){
  if(sh.stop)try{sh.stop(sh)}catch(e){console.warn(e)}
  if(sh.grp&&sh.grp.parent)sh.grp.parent.remove(sh.grp);
  const seen=new Set();const kill=o=>{if(!o||seen.has(o))return;seen.add(o);try{o.dispose&&o.dispose()}catch(e){}};
  if(sh.grp)sh.grp.traverse(o=>{if(o.userData&&o.userData.shared)return;if(o.geometry)kill(o.geometry);const m=o.material;if(m){for(const x of Array.isArray(m)?m:[m]){if(x.map&&!x.map.keep)kill(x.map);kill(x)}}});
  for(const o of sh.own)kill(o)}
function cerEnd(quiet){const sh=CER.on;if(!sh||sh.done)return;sh.done=true;CER.on=null;clearTimeout(sh.to);clearTimeout(sh.to2);
  if(sh.P)P=sh.p0;cerFree(sh);
  const ov=document.getElementById('cerOv');if(ov){ov.classList.remove('on');ov.hidden=true;ov.querySelector('.cer-body').innerHTML=''}
  if(!G3.est&&document.documentElement.dataset.est==='cer')delete document.documentElement.dataset.est;
  G3.mode='est';S.cutA=Math.max(S.cutA||0,.7);   /* the TV camera comes back on a cut */
  if(!quiet&&sh.cb)try{sh.cb()}catch(e){console.error(e)}}
/* a clean screen for a show: the gameplay controls, tips, sheets and the play bar come down (85-ceremony.css also keeps
   them hidden while data-est is 'cer'), the stick lets go and the play clock stops */
function cerClean(){try{if(typeof hint==='function')hint('');if(typeof ctlTipHide==='function')ctlTipHide();if(typeof hideActs==='function')hideActs();
    for(const s of ['#call','#opt','#kick','#card','#snapBar','#celebSheet','#celebBtn','#toBtn','#bulletBtn','#replayBtn','#replayBar','#kickBtn','#hotBar','#photoBar']){const e=$(s);if(e)e.hidden=true}
    for(const s of ['#qcard','#rcard','#sit','#lower']){const e=$(s);if(e)e.classList.remove('on')}
    if(typeof stick!=='undefined')stick=null;if(typeof touch!=='undefined')touch=null;if(typeof aim!=='undefined')aim=null;S.clockRun=false}catch(e){console.warn('clean',e)}}
/* camera: position, target, horizontal field of view (portrait keeps the width, within reason) */
function cerCam(px,py,pz,tx,ty,tz,hf){if(CER.dbg)[px,py,pz,tx,ty,tz,hf]=CER.dbg;   /* QA: a fixed camera on a running show */
  const c=G3.cam,a=G3.w/Math.max(1,G3.h);let v=2*Math.atan(Math.tan(hf*Math.PI/360)/a)*180/Math.PI;v=clamp(v,14,74);
  c.position.set(px,py,pz);c.lookAt(tx,ty,tz);c.fov=v;c.aspect=a;c.updateProjectionMatrix();G3.cs.x=clamp(tx,0,120);G3.cs.z=clamp(tz,0,FW)}
if(typeof g3Camera==='function'){const _gc=g3Camera;g3Camera=function(dt){const sh=CER.on;
  if(sh&&!G3.est&&!S.photo){try{sh.f++;if(sh.f>2)sh.t+=Math.min(dt,.1);if(sh.t>=sh.dur){cerEnd();return _gc.apply(this,arguments)}sh.frame(sh,sh.f>2?Math.min(dt,.1):0);return}catch(e){console.warn('show '+sh.kind,e);cerEnd();return _gc.apply(this,arguments)}}
  return _gc.apply(this,arguments)}}
if(typeof g3Overlays==='function'){const _go=g3Overlays;g3Overlays=function(now){_go.apply(this,arguments);if(CER.on&&G3.ov){const O=G3.ov;for(const k of ['los','fd','ring','ring2','car'])if(O[k])O[k].visible=false}}}
if(typeof g3Chains==='function'){const _gch=g3Chains;g3Chains=function(){if(CER.on&&CER.on.noChains){if(G3.ch&&G3.ch.g)G3.ch.g.visible=false;return}return _gch.apply(this,arguments)}}
addEventListener('pointerdown',ev=>{const sh=CER.on;if(!sh||performance.now()-sh.wall<350)return;if(ev.target&&ev.target.closest&&ev.target.closest('.cer-skip'))return;ev.stopPropagation();ev.preventDefault();cerEnd()},true);
/* the step of a show's timeline: [t0, t1] → 0..1 eased */
const cerSeg=(t,a,b)=>cerEase((t-a)/(b-a));
/* QA / review: jump a running show to t seconds */
function cerSeek(t){const sh=CER.on;if(sh){sh.t=t;sh.f=Math.max(sh.f,3)}}
/* materials and textures that the show frees itself */
function cerMat(sh,o,kind){const m=new (kind==='basic'?THREE.MeshBasicMaterial:kind==='lambert'?THREE.MeshLambertMaterial:THREE.MeshStandardMaterial)(o);sh.own.push(m);return m}
function cerTex(sh,cv){const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=G3.aniso||4;sh.own.push(t);return t}
function cerCv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
/* fitted text on a canvas: font px, max width; League Gothic (the scoreboard face) */
function cerText(g,txt,x,y,px,maxW,fill,stroke,sw){g.save();g.font=`400 ${px}px "League Gothic",${FFONT}`;g.textAlign='center';g.textBaseline='middle';const w=g.measureText(txt).width||1,k=Math.min(1,maxW/w);g.translate(x,y);g.scale(k,1);
  if(stroke){g.lineJoin='round';g.lineWidth=sw||px*.08;g.strokeStyle=stroke;g.strokeText(txt,0,0)}g.fillStyle=fill;g.fillText(txt,0,0);g.restore()}

/* ---------- bowl / playoff identity ---------- */
const CER_SPONSOR={'Pop-Tarts Bowl':'Orlando Bowl','ReliaQuest Bowl':'Tampa Bay Bowl','68 Ventures Bowl':'Mobile Bowl','Famous Idaho Potato Bowl':'Idaho Bowl'};
const CER_BPAL=[['#0E2F5A','#E8B53A'],['#6E1423','#F1D9A8'],['#0D4F4F','#F2C14E'],['#3A2470','#E9C46A'],['#7A3E0B','#F4E3C1'],['#1E4D2B','#E9D8A6'],['#14213D','#FCA311'],['#5B1A3A','#F7D08A']];
function cerHash(s){let h=2166136261;for(const ch of String(s))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0}
/* {kind:'bowl'|'cfp'|'title', name, round, paint:[left, right], ez, ink, edge, year, neutral} or null */
function cerBowlInfo(g){g=g||S.game;if(!g||!(g.bowl||g.cfp||g.fcsp&&/Championship/.test(g.tag||'')))return null;const tag=String(g.tag||''),yr=LG&&LG.season||'';
  const clean=n=>CER_SPONSOR[n]||n;
  if(/National Championship/.test(tag)){const fcs=/FCS/.test(tag);return {kind:'title',name:fcs?'FCS National Championship':'National Championship',round:'Championship',paint:fcs?['FCS NATIONAL','CHAMPIONSHIP']:['NATIONAL','CHAMPIONSHIP'],ez:'#0A0B0D',ink:'#F6E7B0',edge:'#C9A13B',year:yr,neutral:!!g.neutral,po:true}}
  if(g.cfp){const m=/(Quarterfinal|Semifinal|First Round)(?: · (.+))?/.exec(tag),round=m?m[1]:'Playoff',bn=m&&m[2]&&/Bowl/.test(m[2])?clean(m[2]):'';
    return {kind:'cfp',name:bn||'Playoff '+round,bowl:bn,round,paint:bn?[bn.toUpperCase(),'PLAYOFF '+round.toUpperCase()]:['PLAYOFF',round.toUpperCase()],ez:'#0D1014',ink:'#FFFFFF',edge:'#AEB7C2',year:yr,neutral:!!g.neutral,po:true}}
  const n=clean(tag.replace(/^.*· /,'')||'Bowl Game'),pal=CER_BPAL[cerHash(n)%CER_BPAL.length];
  return {kind:'bowl',name:n,bowl:n,round:'',paint:[n.toUpperCase(),n.toUpperCase()],ez:pal[0],ink:'#FFFFFF',edge:pal[1],year:yr,neutral:!!g.neutral}}
/* 08t-scene asks for the end-zone paint of a neutral-site bowl or playoff game (o.bowl); campus playoff games keep the host's */
function cerBowlField(o){try{const b=o&&o.neutral?cerBowlInfo():null;if(!b)return null;return {ez:b.ez,ink:b.ink,edge:b.edge,words:b.paint}}catch(e){return null}}
/* the midfield badge: drawn once per stadium build, a decal like the yard numbers */
function cerBadgeCv(b){const [cv,g]=cerCv(1024,512),cx=512,cy=256;g.clearRect(0,0,1024,512);
  const ring=(rx,ry,c,w)=>{g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}};
  if(b.kind==='bowl'){ring(500,245,b.ez);ring(472,220,b.edge,10);ring(448,198,'rgba(255,255,255,.18)',3);
    cerText(g,String(b.year),cx,cy-140,58,300,b.edge);cerText(g,b.name.replace(/ Bowl$/,'').toUpperCase(),cx,cy-10,170,760,b.ink,shade(b.ez,-.5),12);cerText(g,'BOWL',cx,cy+128,74,300,b.edge)}
  else{const W=940,H=400,x0=cx-W/2,y0=cy-H/2;g.fillStyle=b.ez;g.beginPath();g.moveTo(x0+60,y0);g.lineTo(x0+W-60,y0);g.lineTo(x0+W,cy);g.lineTo(x0+W-60,y0+H);g.lineTo(x0+60,y0+H);g.lineTo(x0,cy);g.closePath();g.fill();
    g.lineWidth=10;g.strokeStyle=b.edge;g.stroke();
    /* bracket lines either side */
    g.strokeStyle=b.edge;g.lineWidth=8;for(const s of [-1,1]){g.beginPath();g.moveTo(cx+s*420,cy-90);g.lineTo(cx+s*370,cy-90);g.lineTo(cx+s*370,cy+90);g.lineTo(cx+s*420,cy+90);g.moveTo(cx+s*370,cy);g.lineTo(cx+s*330,cy);g.stroke()}
    cerText(g,b.kind==='title'?String(b.year)+' · PLAYOFF':'PLAYOFF',cx,cy-128,58,560,b.edge);
    cerText(g,b.kind==='title'?'NATIONAL CHAMPIONSHIP':(b.round||'').toUpperCase(),cx,cy-8,b.kind==='title'?118:150,600,b.ink,'#000',10);
    cerText(g,b.kind==='title'?'★ ★ ★':b.bowl?b.bowl.toUpperCase():String(b.year),cx,cy+122,62,560,b.edge)}
  return cv}
if(typeof t3Build==='function'){const _tb=t3Build;t3Build=function(){const env=_tb.apply(this,arguments);
  try{const b=cerBowlInfo();if(b&&env&&env.group&&typeof t3Decals==='function'){const cv=cerBadgeCv(b),tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=G3.aniso||4;
      let m=new THREE.MeshStandardMaterial({map:tx,transparent:true,depthWrite:false,roughness:.85,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});if(typeof t3PoolMat==='function')m=t3PoolMat(m);
      /* neutral site: the badge at midfield; a campus playoff game keeps the host's midfield and gets one at each 25 */
      const full={u0:0,v0:0,u1:1,v1:1},spots=b.neutral?[{x:60,z:CEN,w:22,h:11}]:[{x:35,z:CEN,w:12,h:6},{x:85,z:CEN,w:12,h:6}];
      const geo=t3Decals(spots.map(s=>Object.assign({rx:1,rz:0,ux:0,uz:-1,c:full},s))),me=new THREE.Mesh(geo,m);me.receiveShadow=true;me.renderOrder=2;env.group.add(me);env.own.push(tx,m,geo);env.cerBadge=me}}
  catch(e){console.warn('bowl badge',e)}return env}}
/* the bowl lower third, with the opening graphic (BC.intro) of a bowl or playoff game */
function cerBowlL3(){const b=cerBowlInfo();if(!b||LG.settings.gfx===false)return;const g=S.game,site=String(g.site||'').trim(),h=S.home,a=S.away;
  let e=document.getElementById('cerL3');if(!e){e=document.createElement('div');e.id='cerL3';document.getElementById('app').appendChild(e)}
  const sub=b.kind==='title'?`${esc(h.abbr)} vs ${esc(a.abbr)} · for the national title`:b.po?`Playoff ${esc(b.round.toLowerCase())}${b.bowl?' · '+esc(b.bowl):''}`:`${esc(h.abbr)} vs ${esc(a.abbr)}`;
  e.style.setProperty('--bz',b.ez);e.style.setProperty('--be',b.edge);
  e.innerHTML=`<div class="bl3"><em>${b.po?'College football playoff':'Bowl season'} · ${esc(String(b.year))}</em><b>${esc(b.kind==='bowl'?'The '+b.name:b.name)}</b><small>${sub}${site?' · '+esc(site):''}</small></div>`;
  e.classList.remove('on');void e.offsetWidth;e.classList.add('on');clearTimeout(CER.l3t);CER.l3t=setTimeout(()=>e.classList.remove('on'),5200)}
if(typeof BC!=='undefined'){const _in=BC.intro;BC.intro=function(){const r=_in.apply(this,arguments);try{if(cerBowlInfo())setTimeout(cerBowlL3,900)}catch(e){console.warn('bowl l3',e)}return r}}

/* ---------- trophy presentation ---------- */
/* the game's MVP on the winning side: the user's player of the game, or the best line of the other team */
function cerMVP(win){const user=win===S.home,ps=(user?S.pst:S.opst)||{},ros=win.roster||[];let best=null,bs=-1;
  for(const id in ps){const s=ps[id],p=ros.find(x=>x.id==id);if(!p||!s)continue;
    let v=(typeof gameXP==='function'&&user?gameXP(s):(s.py||0)/20+(s.ptd||0)*5-(s.int||0)*3+(s.ry||0)/9+(s.rtd||0)*6+(s.recy||0)/9+(s.rectd||0)*6)+((user&&S.dxp&&S.dxp[id]&&S.dxp[id].xp)||0);if(v>bs){bs=v;best=p}}
  if(!best){const dx=user?S.dxp||{}:{};for(const id in dx){const d=dx[id],p=ros.find(x=>x.id==id);const v=(d.tkl||0)+(d.sck||0)*3+(d.dint||0)*4;if(p&&v>bs){bs=v;best=p}}}
  if(!best)best=(typeof starters==='function'&&starters(win,'QB')[0])||ros[0];if(!best)return null;
  const s=ps[best.id]||{},d=(user&&S.dxp&&S.dxp[best.id])||{};let line='';
  if(s.pa)line=`${s.pc}/${s.pa} · ${s.py} yds${s.ptd?' · '+s.ptd+' TD':''}${s.ry>20?' · '+s.ry+' rush yds':''}`;
  else if(s.ra&&s.ry>=(s.recy||0))line=`${s.ra} car · ${s.ry} yds${s.rtd?' · '+s.rtd+' TD':''}`;
  else if(s.rec)line=`${s.rec} rec · ${s.recy} yds${s.rectd?' · '+s.rectd+' TD':''}`;
  else if(d.tkl||d.sck||d.dint)line=`${d.tkl||0} tkl${d.sck?' · '+d.sck+' sck':''}${d.dint?' · '+d.dint+' INT':''}`;
  if(!line&&typeof pgLine==='function'){const sl=pgLine(best);if(!/first game/.test(sl))line='Season: '+sl}
  return {p:best,line}}
/* lathe profile of a two-handled cup (bowls) */
function cerCupGeo(sc){const pts=[[0,0],[.5,0],[.5,.07],[.3,.1],[.16,.18],[.1,.42],[.09,.6],[.14,.66],[.34,.8],[.46,1.02],[.5,1.22],[.53,1.3],[.49,1.3],[.43,1.06],[.3,.84],[.05,.72],[0,.72]].map(([r,y])=>new THREE.Vector2(r*sc,y*sc));return new THREE.LatheGeometry(pts,40)}
function cerTrophy(sh,b,win){const G=new THREE.Group(),env=typeof g3EnvTex==='function'?g3EnvTex(G3.env?G3.env.stage:'day'):null;
  /* metals keep a warm self-light so they read as gold and silver under any sky (a night env map alone turns them olive) */
  const gold=cerMat(sh,{color:'#E7B94E',metalness:.85,roughness:.26,envMap:env,envMapIntensity:1.5,emissive:'#7a5314',emissiveIntensity:.45}),silver=cerMat(sh,{color:'#E3E7EC',metalness:.8,roughness:.24,envMap:env,emissive:'#5d636b',emissiveIntensity:.35}),blk=cerMat(sh,{color:'#15171b',metalness:.3,roughness:.35,envMap:env});
  const add=(geo,m,x,y,z,rx,ry,rz)=>{const o=new THREE.Mesh(geo,m);o.position.set(x||0,y||0,z||0);o.rotation.set(rx||0,ry||0,rz||0);o.castShadow=true;o.receiveShadow=true;G.add(o);return o};
  if(b.kind==='title'){/* a tiered black base, a fluted silver column, a laurel ring and a gold football */
    add(new THREE.CylinderGeometry(.62,.7,.22,40),blk,0,.11);add(new THREE.CylinderGeometry(.5,.56,.2,40),silver,0,.32);add(new THREE.CylinderGeometry(.42,.46,.18,40),blk,0,.51);
    add(new THREE.CylinderGeometry(.16,.24,1.1,24),silver,0,1.15);add(new THREE.TorusGeometry(.34,.05,10,40),gold,0,1.74,0,Math.PI/2);
    const fb=add(new THREE.SphereGeometry(.42,32,20),gold,0,2.06,0,0,0,.35);fb.scale.set(1,.62,.62);
    for(let i=-2;i<=2;i++)add(new THREE.BoxGeometry(.03,.012,.1),silver,i*.08*Math.cos(.35),2.06+.25+i*.08*Math.sin(.35),0,0,0,.35);
    const st=add(new THREE.OctahedronGeometry(.07),gold,0,.62);st.scale.set(1,1,.4)}
  else{add(new THREE.BoxGeometry(.9,.36,.9),blk,0,.18);add(new THREE.BoxGeometry(.78,.06,.78),gold,0,.39);
    add(cerCupGeo(1.05),gold,0,.42);
    for(const s of [-1,1]){const hd=add(new THREE.TorusGeometry(.22,.04,10,24,Math.PI*1.25),gold,s*.5,1.25,0,0,0,s<0?Math.PI*.35:-Math.PI*.35+Math.PI);hd.scale.set(1,1.3,1)}
    add(new THREE.ConeGeometry(.07,.2,20),gold,0,1.5)}
  return G}
function cerStage(sh,win,b){const G=new THREE.Group(),c1=win.c1,c2=cerOn(win.c1,win.c2),Wd=12,Dp=6,Ht=.8;
  const [cv,g]=cerCv(1024,128);g.fillStyle=c1;g.fillRect(0,0,1024,128);g.fillStyle=c2;g.fillRect(0,0,1024,10);g.fillRect(0,118,1024,10);
  cerText(g,b.banner||`${b.kind==='title'?'NATIONAL CHAMPIONS':b.name.toUpperCase()+' CHAMPIONS'} · ${String(win.city||'').toUpperCase()}`,512,66,92,960,c2);   /* b.banner: a rivalry trophy (08y-rivalry) */
  const front=cerMat(sh,{map:cerTex(sh,cv),roughness:.7}),top=cerMat(sh,{color:shade(c1,-.15),roughness:.55}),side=cerMat(sh,{color:shade(c1,-.35),roughness:.7});
  const box=new THREE.Mesh(new THREE.BoxGeometry(Wd,Ht,Dp),[side,side,top,side,front,side]);box.position.y=Ht/2;box.castShadow=box.receiveShadow=true;G.add(box);
  const tm=cerMat(sh,{color:c2,roughness:.4});for(const [w,d,x,z] of [[Wd+.2,.16,0,Dp/2],[Wd+.2,.16,0,-Dp/2],[.16,Dp,Wd/2,0],[.16,Dp,-Wd/2,0]]){const e=new THREE.Mesh(new THREE.BoxGeometry(w,.1,d),tm);e.position.set(x,Ht+.03,z);G.add(e)}
  const ped=new THREE.Mesh(new THREE.CylinderGeometry(.75,.85,1,32),cerMat(sh,{color:'#15171b',roughness:.35,metalness:.2}));ped.position.set(0,Ht+.5,0);ped.castShadow=true;G.add(ped);
  const band=new THREE.Mesh(new THREE.CylinderGeometry(.77,.77,.12,32),cerMat(sh,{color:c1,roughness:.4}));band.position.set(0,Ht+.82,0);G.add(band);
  return {G,top:Ht+1}}
/* confetti: one instanced mesh, team colours (and gold for a title) fluttering down over the stage */
function cerConfetti(sh,cols,n,cx,cz,w,d,h){const geo=new THREE.PlaneGeometry(.2,.13),m=cerMat(sh,{side:THREE.DoubleSide,roughness:.5,metalness:.25}),M=new THREE.InstancedMesh(geo,m,n);M.frustumCulled=false;
  const r=cerRng(n*7+3),C=new THREE.Color(),st=new Float32Array(n*7);
  for(let i=0;i<n;i++){C.set(cols[i%cols.length]);M.setColorAt(i,C);const k=i*7;st[k]=cx+(r()-.5)*w;st[k+1]=h*(.25+r()*.9);st[k+2]=cz+(r()-.5)*d;st[k+3]=r()*6.28;st[k+4]=1.1+r()*1.1;st[k+5]=r()*6.28;st[k+6]=2+r()*4}
  M.instanceColor.needsUpdate=true;sh.grp.add(M);
  const q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),s=new THREE.Vector3(1,1,1),mx=new THREE.Matrix4();
  return {M,tick(dt,t,on){for(let i=0;i<n;i++){const k=i*7;st[k+1]-=st[k+4]*dt;st[k+3]+=st[k+6]*dt;st[k]+=Math.sin(t*1.7+st[k+5])*dt*.6;
      if(st[k+1]<.02){if(on){st[k+1]=h*(.85+r()*.3);st[k]=cx+(r()-.5)*w;st[k+2]=cz+(r()-.5)*d}else{st[k+1]=.02;st[k+4]=0;st[k+6]=0}}
      e.set(st[k+3],st[k+5]+st[k+3]*.5,Math.sin(st[k+3])*.8);q.setFromEuler(e);p.set(st[k],st[k+1],st[k+2]);mx.compose(p,q,s);M.setMatrixAt(i,mx)}M.instanceMatrix.needsUpdate=true}}}
function cerTrophyOn(){return cerOK('ceremony')}
/* called by gameOver (05) once the final graphic is down: returns true when the presentation runs (done() follows it) */
function cerTrophyGo(g,done){
  const b=cerBowlInfo(g);if(!b||!g||g.hs==null||!cerTrophyOn()||b.kind==='cfp'&&!b.bowl)return false;
  const win=S.score[0]>S.score[1]?S.home:S.score[1]>S.score[0]?S.away:null;if(!win)return false;
  if(G3.est){G3.est.cb=null;G3.est.end()}
  const mvp=cerMVP(win),c2=cerOn(win.c1,win.c2),title=b.kind==='title';
  const sx=60,sz=CEN-3,ros=(win.roster||[]).slice().sort((a,c)=>ovr99(c)-ovr99(a)).slice(0,18);
  const ring=ros.map((pl,i)=>{const n=ros.length,a=Math.PI*(.12+.76*(i/(n-1||1))),R=8.4+(i%2)*1.6,x=sx-Math.cos(a)*R,y=sz-Math.sin(a)*R*.62-1.2;
    return {side:'o',role:pl.pos==='OL'||pl.pos==='DL'?pl.pos:pl.pos==='QB'?'QB':'WR',key:'T'+i,team:win,user:win===S.home,x,y:y-5,vx:0,vy:0,z:0,pl,num:pl.num,face:1,phase:i,fallen:false,fallP:0,stun:0,_tx:x,_ty:y,_d:.15*i}});
  const lose=win===S.home?S.away:S.home,lr=cerRng((lose.id|0)*7+3),walk=(lose.roster||[]).slice().sort((a,c)=>ovr99(c)-ovr99(a)).slice(0,9).map((pl,i)=>{const sd=i%2?1:-1,x=sx+sd*(15+lr()*16),y=sz-1-lr()*8;
    return {side:'o',role:pl.pos==='OL'||pl.pos==='DL'?pl.pos:'WR',key:'L'+i,team:lose,user:lose===S.home,x,y,vx:0,vy:0,z:0,pl,num:pl.num,face:1,phase:i,fallen:false,fallP:0,stun:0,_x0:x,_y0:y,_v:1.15+lr()*.4,_lose:1}});
  const sh={kind:'trophy',dur:title?12.5:11,cb:done,P:ring.concat(walk),noChains:true,
    html:`<div class="cer-tro" style="--c1:${win.c1};--c2:${c2};--k:${inkOn(win.c1)}"><em>${esc(b.kind==='title'?String(b.year)+' '+b.name:b.kind==='cfp'?b.name+' · playoff '+b.round.toLowerCase():b.name)}</em><b>${esc(b.head||(title?'National champions':'Champions'))}</b><span>${tvLogo(win,'sm')}${esc(win.city)} ${esc(win.name)}</span></div>
      ${mvp?`<div class="cer-mvp" style="--c1:${win.c1};--c2:${c2}">${photoHTML(mvp.p,54,'',win,true)}<div><em>${title?'Championship':esc(b.kind==='bowl'?b.name:'Game')} MVP</em><b>${esc(fullName(mvp.p))}</b><small>${esc(mvp.p.pos)} · ${esc(win.abbr)}${mvp.line?' · '+esc(mvp.line):''}</small></div></div>`:''}`,
    build(sh){const st=cerStage(sh,win,b);st.G.position.set(sx,0,sz);sh.grp.add(st.G);const tr=cerTrophy(sh,b,win);tr.position.set(sx,st.top,sz);tr.scale.setScalar(title?1.15:1.25);sh.grp.add(tr);sh.tr=tr;
      const cols=[win.c1,c2,'#FFFFFF',win.c1];if(title)cols.push('#E8C25A','#E8C25A');sh.cf=cerConfetti(sh,cols,title?1500:900,sx,sz,46,30,26);
      if(typeof crowdShot==='function')try{crowdShot('yay',.55,{attack:.3,len:5,rel:1.4})}catch(e){}},
    frame(sh,dt){const t=sh.t;
      for(const p of sh.P){if(p._lose){const ox=p.x,oy=p.y;p.y=p._y0-t*p._v;p.x=p._x0+Math.sin(t*.4+p.phase)*.3;p.vx=dt>0?(p.x-ox)/dt:0;p.vy=dt>0?(p.y-oy)/dt:0;continue}   /* heads down, off to their sideline (away from the camera) */
        const k=cerSeg(t,p._d,p._d+1.8),ox=p.x,oy=p.y;p.x=p._tx;p.y=cerLerp(p._ty-5,p._ty,k);p.vx=dt>0?(p.x-ox)/dt:0;p.vy=dt>0?(p.y-oy)/dt:0;
        if(k>=1&&typeof A3!=='undefined'){const f=A3.figs.get(p.pl);if(f){f.a.yaw=Math.PI/2;f.a.yi=true;p.vx=p.vy=0}}   /* in place: face the camera */
        p.z=t>2.4?Math.max(0,Math.sin((t+p.phase*.37)*7.5))*(.18+(p.phase%3)*.08)*(t<sh.dur-1?1:0):0}
      if(sh.tr)sh.tr.rotation.y=Math.sin(t*.5)*.25;
      sh.cf.tick(dt,t,t<sh.dur-2.5);
      /* the camera: wide from the 30 over the near sideline, then round and in on the trophy */
      const a=cerLerp(-.62,.38,cerSeg(t,0,sh.dur)),R=cerLerp(30,14.5,cerSeg(t,.4,7)),hh=cerLerp(11,4.4,cerSeg(t,.4,7)),ty=cerLerp(1.2,2.4,cerSeg(t,.4,7));
      cerCam(sx+Math.sin(a)*R,hh,sz+Math.cos(a)*R,sx,ty,sz,cerLerp(52,40,cerSeg(t,0,6)))}};
  S.stormT=Math.max(S.stormT||0,sh.dur+4);   /* 09: the main loop keeps drawing after the final whistle */
  const of0=LG.settings.officials;LG.settings.officials=false;   /* the crew has left the field */
  const back=()=>{S.stormT=0;if(of0===undefined)delete LG.settings.officials;else LG.settings.officials=of0};
  const ok=cerStart(sh);if(!ok){back();return false}const oe=sh.stop;sh.stop=()=>{back();if(oe)oe()};return true}
if(typeof SETTINGS_EXTRA!=='undefined')SETTINGS_EXTRA.push({card:'Broadcast',key:'ceremony',label:'Trophy presentations',opts:[[1,'On'],[0,'Off']],def:1,bool:true,note:'3D: after a bowl or playoff win, the trophy on a stage in the winner’s colours, confetti and the game’s MVP. Tap to skip.'});
