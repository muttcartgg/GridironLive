/* =========================================================
   08w · The Home backdrop from the real 3D stadium, and load-time work kept off the critical path
   hubBg(u)     Home (04 showHub) shows the user's own stadium: rendered once offscreen with the game's scene and stadium
                code (08t: g3EnsureEnv, the 08v post pipeline) from a wide establishing angle at golden hour, then blurred,
                darkened and graded on a 2D canvas and kept as a JPEG in KV ('gl3.hbg.p' / 'gl3.hbg.l', one per
                orientation) under a key of the team, a hash of its stadium data and colours (HBG.ver bumps it when the
                look changes) and a size bucket. A cached picture shows at once with nothing painted; otherwise the painted
                backdrop (04f hubBackdrop) shows at once, the snapshot renders in idle slices in the background and
                crossfades in (#hub::before, 97-broadcast.css). No WebGL, a failed step or the 2D QA mode: the painted
                backdrop simply stays.
   g3Prewarm    the next game's stadium, athlete materials, shader programs and texture uploads, built in idle slices
                before kickoff: from Home once its backdrop has settled (hbgNext) and from the hub's pregame sheet, with S
                staged for that game, then on through the studio show, which draw3D holds (g3Hold) until it is done
                (g3PrewarmCovered starts one if none ran), so kickoff has nothing left to build.
   g3Stage      S set up for a game that has not started, for one synchronous call, then put back.
   hbIdle       runs work when no finger is down and nothing scrolls (Safari has no requestIdleCallback).
   ========================================================= */
const HB={lastIn:0};
for(const ev of ['pointerdown','touchmove','wheel','keydown'])addEventListener(ev,()=>{HB.lastIn=performance.now()},{capture:true,passive:true});
function hbIdle(fn,delay){setTimeout(function go(){if(performance.now()-HB.lastIn<350||document.hidden){setTimeout(go,250);return}
  if(window.requestIdleCallback)requestIdleCallback(()=>fn(),{timeout:500});else fn()},delay||0)}
const hbWait=ms=>new Promise(r=>hbIdle(r,ms||16));
/* ---------- S for a game that has not started (05 startUserGame sets the same fields at kickoff) ---------- */
const G3STG=['home','away','userHome','neutral','slot','wx','q','clock','qlen','ot','game'];
function g3Stage(o,fn){if(!o)return fn();const old={};for(const k of G3STG)old[k]=S[k];try{Object.assign(S,o);return fn()}finally{for(const k of G3STG)S[k]=old[k]}}
function g3GameS(g){const u=T(LG.user),opp=T(g.h===LG.user?g.a:g.h),h=T(g.h),ql=LG.settings.qlen;
  return {game:g,home:u,away:opp,userHome:g.h===LG.user&&!g.neutral,neutral:!!g.neutral,slot:g.slot||'Afternoon',
    wx:!g.neutral&&h&&h.std&&h.std.rf&&LG.settings.realStadiums!==false?'Clear':g.wx||'Clear',q:1,clock:ql,qlen:ql,ot:false}}
function hbgOn(){return typeof THREE!=='undefined'&&!window.__QA2D__&&G3.ok!==false&&typeof is3D==='function'&&is3D()}
/* shader programs: in parallel when the GPU can (KHR_parallel_shader_compile), with the post pipeline's target bound as
   08v g3qCompile does; otherwise 08v's synchronous compile */
function g3Compile(){const R=G3.R;if(!R)return Promise.resolve();let par=false;try{par=typeof R.compileAsync==='function'&&R.extensions.has('KHR_parallel_shader_compile')}catch(e){}
  if(!par){if(typeof g3qCompile==='function')g3qCompile();else try{R.compile(G3.scene,G3.cam)}catch(e){}return Promise.resolve()}
  let p;try{R.setRenderTarget(typeof GQPP!=='undefined'&&GQPP.ok?GQPP.rt:null);p=R.compileAsync(G3.scene,G3.cam)}catch(e){p=Promise.resolve()}finally{R.setRenderTarget(null)}
  return Promise.resolve(p).catch(()=>{})}
/* every texture in the scene to the GPU now (the first frame would upload them) */
function g3Upload(){const R=G3.R;if(!R||typeof R.initTexture!=='function')return;const seen=new Set(),up=v=>{if(v&&v.isTexture&&!v.isRenderTargetTexture&&!seen.has(v)&&v.image){seen.add(v);try{R.initTexture(v)}catch(e){}}};
  G3.scene.traverse(o=>{if(!o.material)return;for(const m of [].concat(o.material)){if(!m)continue;for(const k in m)if(k!=='envMap'||m[k])up(m[k]);if(m.uniforms)for(const k in m.uniforms)up(m.uniforms[k]&&m.uniforms[k].value)}})}
/* the athletes: both teams' materials and textures (08u a3Team) and one stand-in figure each (plus an official), so their
   programs compile now; the stand-ins go once compiled. draw3D resets the athletes when a new game begins: done here. */
function g3WarmAth(g){if(typeof A3==='undefined'||typeof a3Fig!=='function'||!G3.actors||!S.home||!S.away)return [];
  if(g&&G3.gref!==g){g3ResetAth();G3.gref=g}
  if(A3.g!==G3.actors){if(A3.g)ath3dReset();A3.g=G3.actors}
  const figs=[];try{[S.home,S.away].forEach((t,i)=>figs.push(a3Fig({x:60,y:CEN,num:10+i,side:i?'d':'o',team:t,role:'QB',pl:{pos:'QB',ht:74,wt:215,tone:i,id:i+1}},t)));
    figs.push(a3Fig({ref:'R',tone:0,x:60,y:CEN},null));if(typeof ath3dWarm==='function')ath3dWarm()}catch(e){console.warn('athlete warm-up',e)}
  for(const f of figs)for(const m of [f.body,f.num,f.helm,f.hnum,f.hlogo])if(m)m.visible=false;return figs}
/* ---------- the next game, built before kickoff ---------- */
const G3PW={job:null};
function g3Prewarm(o,valid){if(!hbgOn()||!LG)return;let ek='';try{ek=g3Stage(o,()=>S.home&&S.away?t3EnvKey():'')}catch(e){}if(!ek)return;
  const J=G3PW.job;if(J&&!J.dead&&J.ek===ek){J.o=o;J.valid=valid;return}if(J)J.dead=true;if(G3.pw===ek&&G3.key===ek)return;
  const job={ek,o,valid,dead:false,t0:performance.now(),log:[]};G3PW.job=job;hbIdle(()=>g3PwRun(job),120)}
async function g3PwRun(job){const ok=()=>!job.dead&&G3PW.job===job&&job.valid(),log=s=>job.log.push(s+' '+Math.round(performance.now()-job.t0));let figs=[];
  try{if(!ok()||!g3Init())return;if(S.phase==='hub')g3Show(false);
    for(let i=0;i<25&&!G3.fontOk;i++)await new Promise(r=>setTimeout(r,80));job.ek=g3Stage(job.o,t3EnvKey);   // the key carries fontOk
    await hbWait();if(!ok())return;
    if(G3.key!==job.ek){g3Stage(job.o,()=>{g3EnsureEnv();if(typeof g3qEnv==='function')g3qEnv(G3.env)});log('build')}
    await hbWait();if(!ok()||G3.key!==job.ek)return;
    figs=g3Stage(job.o,()=>g3WarmAth(job.o?job.o.game:S.game));log('athletes');
    await hbWait();if(!ok())return;
    await g3Stage(job.o,()=>{hbgCam(G3.w||innerWidth,G3.h||innerHeight);g3Light();return g3Compile()});log('compile');
    await hbWait();if(!ok()||G3.key!==job.ek)return;
    g3Upload();log('upload');
    await hbWait();if(!ok()||G3.key!==job.ek)return;
    /* one frame at the game's size, unseen (the canvas is hidden on the hub, held behind the studio): render targets sized,
       shadow programs compiled, anything left uploaded */
    g3Stage(job.o,()=>{g3Size();hbgCam(G3.w,G3.h);g3Light();if(typeof s3Frame==='function')s3Frame(G3.env);if(typeof g3qRender==='function')g3qRender();else G3.R.render(G3.scene,G3.cam)});log('frame');
    G3.pw=job.ek;G3.warm=typeof A3!=='undefined'?A3.teams.size:0;   // draw3D's first frame: nothing left to compile
  }catch(e){console.warn('3D prewarm',e)}
  finally{for(const f of figs)try{a3Drop(f)}catch(e){}if(G3PW.job===job)G3PW.job=null;G3PW.last=job.log}}
const g3StudioUp=()=>{const s=document.getElementById('studio');return !!(s&&!s.hidden)};
/* the studio show (08b) is a see-through sheet over the field: until this game's world is built and warmed, draw3D (08t)
   treats it as covered, so the show appears at once and the stadium comes up behind it when ready */
function g3Hold(){if(!g3StudioUp()||S.ff||!S.home||!S.away){G3PW.up=0;return false}
  const now=performance.now();if(!G3PW.up)G3PW.up=now;if(now-G3PW.up<300)return true;   // the show paints first, the field after
  let k='';try{k=t3EnvKey()}catch(e){return false}
  const J=G3PW.job;return G3.key!==k||!!(J&&!J.dead&&J.ek===k)}
/* draw3D while a screen covers the field (or g3Hold): build what the first uncovered frame would */
function g3PrewarmCovered(){if(G3PW.job||G3.fr%12!==1||!S.home||!S.away||S.ff)return;let k='';try{k=t3EnvKey()}catch(e){return}if(G3.key===k&&G3.pw===k)return;
  g3Prewarm(null,()=>(!!document.querySelector('#app>.screen:not([hidden])')||g3StudioUp())&&!S.ff)}
/* ---------- the Home backdrop ---------- */
const HBG={ver:1,job:null,log:[]};
function hbgSize(){const w=innerWidth||1,h=innerHeight||1,p=h>w,L=Math.max(w,h),s=Math.min(w,h),ar=Math.min(3,Math.max(1,Math.round(L/s*4)/4)),lp=L>1000?960:720,sp=Math.round(lp/ar);
  return {p,w:p?sp:lp,h:p?lp:sp,b:(p?'p':'l')+ar+'@'+lp}}
function hbgHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
function hbgKey(u,z){const sd=u.std&&LG.settings.realStadiums!==false?u.std:0;
  return ['v'+HBG.ver,u.id,hbgHash(JSON.stringify([u.c1,u.c2,u.city,u.name,u.abbr,u.stadium,u.cap,sd,typeof stadOf==='function'?stadOf(u):0])),z.b].join('|')}
/* the snapshot's S: the user's team at home on a clear afternoon, the third quarter (08f lightStage: golden hour), against
   this week's home opponent when there is one (08t-stadium3d caches the stadium by host and visitor: kickoff reuses it) */
function hbgS(u){const g=typeof userGameThisWeek==='function'?userGameThisWeek():null,ql=LG.settings.qlen||300;
  const opp=g&&g.h===LG.user&&!g.neutral?T(g.a):LG.teams.find(t=>t!==u&&t.conf===u.conf)||LG.teams.find(t=>t!==u);
  return {home:u,away:opp,userHome:true,neutral:false,slot:'Afternoon',wx:'Clear',q:3,clock:ql,qlen:ql,ot:false}}
/* a wide establishing angle from the camera side, clear of the light towers (as 08t g3EstCam picks its sweep) */
function hbgCam(w,h){const st=G3.env&&G3.env.std3,X=st?st.ext:{x:118,z:88,h:86},R=Math.max(X.x,X.z*1.3)*1.25+38,c=G3.cam,port=h>w*1.05,PI=Math.PI;
  const tw=st&&st.towers?st.towers:[[-53,-53],[173,-53],[-53,FW+53],[173,FW+53]],az=tw.map(([x,z])=>Math.atan2(z-CEN,x-60)),b0=st&&st.lt&&st.lt.id==='N'?-PI/2:PI/2;let a=b0+.36,bs=-1;
  for(const cand of [b0+.36,b0-.36,b0+.2,b0-.2,b0+.55,b0-.55,b0]){let m=9;for(const t of az)m=Math.min(m,Math.abs(Math.atan2(Math.sin(t-cand),Math.cos(t-cand)))-.22);if(m>.12){a=cand;break}if(m>bs){bs=m;a=cand}}
  /* high enough that the sight line clears the near stands and looks down into the bowl at the far side and press box */
  const rr=R*(port?1.02:.96),hh=Math.max(R*(port?.98:.7),X.h*2.2+30);
  c.position.set(60+Math.cos(a)*rr,hh,CEN+Math.sin(a)*rr);c.lookAt(60,X.h*(port?.25:.1),CEN-(port?4:10));c.fov=port?56:36;c.aspect=w/Math.max(1,h);c.updateProjectionMatrix();c.updateMatrixWorld();
  G3.cs.x=60;G3.cs.z=CEN}
/* one offscreen frame at the bucket's size (the 08v pipeline: MSAA, AO, bloom, grade), read back into a 2D canvas */
function hbgRender(z){const R=G3.R,pr=R.getPixelRatio(),w0=G3.w,h0=G3.h,cs=[G3.cs.x,G3.cs.z],md=G3.mode,hid=[],comp=typeof GQPP!=='undefined'&&GQPP.ok?GQPP.comp:null;
  for(const ch of G3.scene.children){if(ch===G3.env.group||ch.isLight||ch===G3.sun.target||ch===G3.fill.target||!ch.visible)continue;ch.visible=false;hid.push(ch)}
  try{G3.mode='hbg';R.setPixelRatio(1);if(comp)comp.setPixelRatio(1);R.setSize(z.w,z.h,false);G3.w=z.w;G3.h=z.h;if(typeof g3qResize==='function')g3qResize();
    hbgCam(z.w,z.h);g3Light();if(typeof s3Frame==='function')s3Frame(G3.env);g3Crowd(0,performance.now());
    if(typeof g3qRender==='function')g3qRender();else R.render(G3.scene,G3.cam);
    const cv=document.createElement('canvas');cv.width=z.w;cv.height=z.h;cv.getContext('2d').drawImage(R.domElement,0,0,z.w,z.h);return cv}
  finally{for(const ch of hid)ch.visible=true;G3.mode=md;G3.cs.x=cs[0];G3.cs.z=cs[1];R.setPixelRatio(pr);if(comp)comp.setPixelRatio(pr);
    if(w0&&h0){R.setSize(w0,h0,true);G3.w=w0;G3.h=h0;if(typeof g3qResize==='function')g3qResize()}else{G3.w=0;G3.h=0}}}
/* legibility: a soft blur (down and back up: no canvas filter needed), a little of the sharp frame back so the stadium
   still reads, the team colour washed in from the left, darker toward the bottom where the cards sit, a vignette */
function hbgGrade(src,u){const w=src.width,h=src.height,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  const s=document.createElement('canvas');s.width=Math.max(8,Math.round(w/5));s.height=Math.max(8,Math.round(h/5));const sg=s.getContext('2d');sg.imageSmoothingEnabled=true;sg.imageSmoothingQuality='high';sg.drawImage(src,0,0,s.width,s.height);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(s,0,0,w,h);g.globalAlpha=.3;g.drawImage(src,0,0);g.globalAlpha=1;
  g.globalCompositeOperation='soft-light';const tw=g.createLinearGradient(0,0,w,h*.4);tw.addColorStop(0,u.c1||'#334');tw.addColorStop(.7,'rgba(128,128,128,0)');g.fillStyle=tw;g.fillRect(0,0,w,h);
  g.globalCompositeOperation='source-over';
  const dk=g.createLinearGradient(0,0,0,h);dk.addColorStop(0,'rgba(5,7,11,.22)');dk.addColorStop(.5,'rgba(5,7,11,.36)');dk.addColorStop(1,'rgba(5,7,11,.7)');g.fillStyle=dk;g.fillRect(0,0,w,h);
  const vg=g.createRadialGradient(w/2,h*.42,Math.min(w,h)*.25,w/2,h*.42,Math.hypot(w,h)*.62);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=vg;g.fillRect(0,0,w,h);
  return new Promise(res=>{const fall=()=>{try{res(c.toDataURL('image/jpeg',.8))}catch(e){res('')}};if(!c.toBlob)return fall();
    try{c.toBlob(b=>{if(!b)return fall();const fr=new FileReader();fr.onload=()=>res(String(fr.result||''));fr.onerror=fall;fr.readAsDataURL(b)},'image/jpeg',.8)}catch(e){fall()}})}
function hbgShow(h,k,url){const im=new Image();im.onload=im.onerror=()=>{if(h._k3!==k)return;h.style.setProperty('--hub-bg3',`url(${url})`);requestAnimationFrame(()=>{if(h._k3===k){h.classList.add('bg3');h._bg3=k}})};im.src=url}
/* called by 04 showHub on every visit: a no-op while this team's picture is up or on its way */
function hubBg(u){const h=$('#hub');if(!h||!u||!LG)return;const z=hbgSize(),k=hbgKey(u,z),slot='gl3.hbg.'+(z.p?'p':'l');
  if(h._k3===k&&(h._bg3===k||HBG.job&&HBG.job.k===k&&!HBG.job.dead))return;
  if(h._k3!==k){h._k3=k;h._bg3='';h.classList.remove('bg3')}
  const take=v=>{if(typeof v!=='string'||!v.startsWith(k+'\n'))return false;hbgShow(h,k,v.slice(k.length+1));return true};
  if(KV.ready(slot)&&take(KV.get(slot))){if(h._bg){h._bg='';h.style.setProperty('--hub-bg','none')}hbIdle(hbgNext,1500);return}   // cached: nothing to paint
  {const bg=hubBackdrop(u);if(h._bg!==bg){h._bg=bg;h.style.setProperty('--hub-bg',bg?`url(${bg})`:'none')}}   // the painted backdrop, at once
  if(!hbgOn())return;
  if(!KV.ready(slot)){KV.need([slot]).then(()=>{if(h._k3===k&&!take(KV.get(slot)))hbgQueue(u,k,z,slot)});return}
  hbgQueue(u,k,z,slot)}
function hbgQueue(u,k,z,slot){const J=HBG.job;if(J&&J.k===k&&!J.dead)return;if(J)J.dead=true;const job={k,u,z,slot,dead:false,t0:performance.now()};HBG.job=job;hbIdle(()=>hbgRun(job),700)}
async function hbgRun(job){const ok=()=>!job.dead&&HBG.job===job&&S.phase==='hub'&&LG&&T(LG.user)===job.u,log=s=>HBG.log.push(s+' '+Math.round(performance.now()-job.t0));
  try{if(!ok())return;if(!g3Init()){log('no webgl');return}g3Show(false);
    for(let i=0;i<25&&!G3.fontOk;i++)await new Promise(r=>setTimeout(r,80));
    await hbWait();if(!ok())return;
    const o=hbgS(job.u);job.ek=g3Stage(o,()=>{if(G3.key!==t3EnvKey()){g3EnsureEnv();if(typeof g3qEnv==='function')g3qEnv(G3.env)}return G3.key});log('build');
    await hbWait();if(!ok())return;
    await g3Stage(o,()=>{hbgCam(job.z.w,job.z.h);g3Light();return g3Compile()});log('compile');
    await hbWait();if(!ok())return;
    const cv=g3Stage(o,()=>G3.key===job.ek?hbgRender(job.z):null);if(!cv)return;log('render');
    await hbWait();if(!ok())return;
    const url=await hbgGrade(cv,job.u);if(!url||!url.startsWith('data:image/'))return;log('graded '+(url.length>>10)+'KB');
    KV.set(job.slot,job.k+'\n'+url);const h=$('#hub');if(h._k3===job.k)hbgShow(h,job.k,url);hbIdle(hbgNext,1200);
  }catch(e){console.warn('Home backdrop',e);log('error '+(e&&e.message))}
  finally{if(HBG.job===job)HBG.job=null}}
/* with Home settled, this week's game builds next in idle time (stadium, athletes, shaders, uploads), so Play game and
   the pregame screens find it ready; the pregame sheet and the studio show keep the same job going */
function hbgNext(){if(!hbgOn()||!LG||S.phase!=='hub'||typeof userGameThisWeek!=='function'||HBG.job)return;const g=userGameThisWeek();if(!g)return;
  g3Prewarm(g3GameS(g),()=>S.phase==='hub'&&!!LG&&userGameThisWeek()===g||S.game===g&&g3StudioUp())}
addEventListener('resize',()=>{clearTimeout(HBG.rz);HBG.rz=setTimeout(()=>{if(S.phase==='hub'&&LG&&!$('#hub').hidden)hubBg(T(LG.user))},400)});
