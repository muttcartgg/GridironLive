/* =========================================================
   08t · 3D broadcast style, part 0: the light through the game, and the crowd's mood
   The time of day is one number, G3T.s: 0 midday · .3 afternoon · .55 golden hour · .7 sunset · .85 dusk · 1 night.
   Noon kicks drift 0 → .12 over the game; 3:30 kicks run .2 → 1 (golden hour in the 2nd quarter, sunset early in the
   3rd, dusk at the end of it, stadium-lit night through the 4th); 7:30 kicks hold 1; domes keep their interior look.
   Everything that depends on it blends per frame from the keyframes below: the sky dome (and the sun's glow in it), the
   sun's colour, height and bearing (so shadows lengthen and turn), the hemisphere, the light banks' panels and glows,
   how dark the stands and the crowd sit, fog, exposure and 08v's grade. The env key carries only the light *kind*
   (t3LightKind), never the stage: nothing is rebuilt and nothing pops, and s itself eases (G3T.rate per second).
   At night the key light is the far light banks (high, crisp shadows), a back light from the opposite banks gives the
   turf its sheen, and the turf sits in pools of light (t3PoolMat) with the bowl dark beyond it.
   Crowd mood (t3Mood): standing on third and fourth down (the defence's crowd loudest), in the red zone and with the
   ball in the air, sway between plays, eruptions on scores and takeaways for the side that cheers them (the home crowd
   goes quiet on the visitors' touchdown and their corner erupts), and a crowd that trails big sits on its hands.
   ========================================================= */
const G3T={s:null,snap:0,env:null,rate:.05,k:'',T:null};
/* keyframes: sky [top, horizon, ground]; hemisphere [sky, ground, intensity]; key [colour, intensity, elevation°, dx, dz];
   fill; exposure; L the stadium lights (0 off .. 1 blazing); D how dark it is (stands, crowd, fog, pools) */
const T3K=[
  {s:0,  sky:['#2f63b4','#a9c8ea','#d8e6f3'],h:['#c4dbff','#3f5d2c',1.12],k:['#fff4e2',2.75,56,-.55,-.83],f:0,  ex:1,   L:0,  D:0},
  {s:.3, sky:['#3d65a6','#cbc4ad','#e8dabf'],h:['#d6d2c6','#3d5130',1.04],k:['#ffdcab',2.6,34,-.86,-.5], f:0,  ex:1.04,L:.03,D:0},
  {s:.55,sky:['#2f4a8a','#eaa86c','#f3c88e'],h:['#d2ad95','#34462a',.96], k:['#ffbb70',2.75,16,-.95,-.32],f:.1,ex:1.16,L:.32,D:.12},
  /* sunset: the banks have taken over the key (white with the sky's warmth), the sky and the bowl still glow orange */
  {s:.66,sky:['#1d2a5a','#e27a46','#f2a866'],h:['#a08088','#262e1c',.46], k:['#ffb878',2.35,40,-.62,.45],f:.3, ex:.92, L:.72,D:.44},
  {s:.85,sky:['#040a20','#232b56','#3e3458'],h:['#2c3a64','#0c120a',.16], k:['#f0f2ff',3.5,53,-.55,.62], f:.46,ex:.82, L:.98,D:.84},
  {s:1,  sky:['#000003','#01040c','#081022'],h:['#101828','#030403',.045],k:['#eef3ff',3.8,55,-.55,.62], f:.5, ex:.75, L:1,  D:1}];
/* a dome: lit from the roof, no sky, nothing to wait for */
const T3KIN={s:-1,sky:['#15181e','#262a31','#1d2126'],h:['#e2e7ef','#4a5640',.92],k:['#fff6ea',2.45,72,-.3,.3],f:.32,ex:.95,L:1,D:0,dome:1};
const T3SUN=[[0,56],[.3,34],[.55,15],[.7,4],[.85,-5],[1,-16]];   // the sun itself (its glow in the sky): elevation by s
const T3FD=[.05,.3,-.95];   // the night back light: from the far banks, low, toward the camera
function t3Pw(x,X,Y){if(x<=X[0])return Y[0];for(let i=1;i<X.length;i++)if(x<=X[i]){const f=(x-X[i-1])/(X[i]-X[i-1]);return Y[i-1]+(Y[i]-Y[i-1])*f}return Y[Y.length-1]}
/* the light kind of this game: 'in' a dome / retractable roof, 'pm' a 7:30 kick, 'aft' a 3:30 kick, 'day' noon */
function t3LightKind(){if(typeof stdIndoor==='function'&&stdIndoor())return 'in';return S.slot==='Primetime'?'pm':S.slot==='Afternoon'?'aft':'day'}
/* where the light should be now (no easing); -1 for a dome */
function t3TodTarget(){const k=t3LightKind();if(k==='in')return -1;if(k==='pm')return 1;const p=typeof progress==='function'?progress():0;
  return k==='day'?.12*p:t3Pw(p,[0,.25,.5,.62,.75,.84],[.2,.4,.62,.71,.87,1])}
/* the blended keyframe for s (one reused object; colours in linear space) */
const T3KC=[];
function t3Key(s){const T=G3T.T||(G3T.T={sky:[new THREE.Color(),new THREE.Color(),new THREE.Color()],h0:new THREE.Color(),h1:new THREE.Color(),hi:1,kc:new THREE.Color(),ki:1,dir:new THREE.Vector3(),f:0,ex:1,L:0,D:0,s:0,dome:0,sun:new THREE.Vector3(),sunA:0});
  if(!T3KC.length)for(const k of [...T3K,T3KIN])T3KC.push({sky:k.sky.map(t3Col),h0:t3Col(k.h[0]),h1:t3Col(k.h[1]),kc:t3Col(k.k[0]),dir:(()=>{const e=k.k[2]*Math.PI/180,c=Math.cos(e);return new THREE.Vector3(k.k[3]*c,Math.sin(e),k.k[4]*c).normalize()})()});
  let a,b,f;if(s<0){a=b=T3K.length;f=0}else{let i=1;while(i<T3K.length-1&&s>T3K[i].s)i++;a=i-1;b=i;f=clamp((s-T3K[a].s)/(T3K[b].s-T3K[a].s),0,1)}
  const A=a<T3K.length?T3K[a]:T3KIN,B=b<T3K.length?T3K[b]:T3KIN,CA=T3KC[a],CB=T3KC[b],l=(x,y)=>x+(y-x)*f;
  for(let i=0;i<3;i++)T.sky[i].copy(CA.sky[i]).lerp(CB.sky[i],f);T.h0.copy(CA.h0).lerp(CB.h0,f);T.h1.copy(CA.h1).lerp(CB.h1,f);T.kc.copy(CA.kc).lerp(CB.kc,f);
  T.dir.copy(CA.dir).lerp(CB.dir,f).normalize();T.hi=l(A.h[2],B.h[2]);T.ki=l(A.k[1],B.k[1]);T.f=l(A.f,B.f);T.ex=l(A.ex,B.ex);T.L=l(A.L,B.L);T.D=l(A.D,B.D);T.s=s;T.dome=s<0?1:0;
  /* the sun's glow: low in the west (screen left) through the golden hour, an afterglow on the horizon at dusk */
  const se=(s<0?-20:t3Pw(s,T3SUN.map(x=>x[0]),T3SUN.map(x=>x[1])))*Math.PI/180,sa=s<0?0:t3Pw(s,[0,.3,.55,.7],[.55,.86,.95,.98]);
  T.sun.set(-sa*Math.cos(se),Math.sin(se),-Math.sqrt(Math.max(0,1-sa*sa))*Math.cos(se)).normalize();T.sunA=s<0?0:t3Pw(s,[0,.3,.55,.7,.8,.9,1],[.12,.2,.5,.95,.55,.12,0]);
  return T}
/* the light stage name for code that still wants one (helmet reflections, 08u: a new one at most twice a game) */
const t3StageOf=s=>s<0?'day':s>=.8?'night':s>=.6?'sunset':'day';
const T3POOL={value:0};   // turf pools of light (0 by day, 1 at night): one uniform shared by the turf, its paint and the ground round it
/* the light banks' extra shadows (the key light casts the real one): up to 24 players as soft capsules on the turf, one
   from each of three more banks (direction away from the bank × length); uMS 0 turns them off (by day, Performance) */
const T3MS={uMS:{value:0},uPl:{value:Array.from({length:24},()=>new THREE.Vector4())},uLs:{value:[[.68,.73,1.5],[-.68,.73,1.6],[-.7,-.71,1.45]].map(v=>new THREE.Vector3(...v))},
  uCS:{value:0},uDQ:{value:1},uDet:{value:(()=>{const t=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);t.needsUpdate=true;return t})()}};   // 08v-look: contact shadows (strength; uPl.z fades a man off the ground) and the grass detail map
/* (the Realistic look, 08v-look) uDetK per material: how much of the grass-blade detail shows (turf 1, paint about .5, 0 off) */
/* turf, its paint and the ground round it: at night the field sits in pools of light, brightest between the hashes and
   falling away toward the sidelines and the end zones, the ground beyond going dark; every player throws a shadow from
   each bank */
function t3PoolMat(m){m.userData.t3dk={value:0};m.onBeforeCompile=sh=>{sh.uniforms.uPool=T3POOL;Object.assign(sh.uniforms,T3MS);sh.uniforms.uDetK=m.userData.t3dk;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vPw;').replace('#include <project_vertex>','#include <project_vertex>\n\tvPw=(modelMatrix*vec4(transformed,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vPw;uniform float uPool,uMS,uCS,uDetK,uDQ;uniform sampler2D uDet;uniform vec4 uPl[24];uniform vec3 uLs[3];
float t3Pool(vec2 p){float ct=1.;if(uCS>.001){for(int i=0;i<24;i++){vec4 q=uPl[i];vec2 d=p-q.xy;float r2=dot(d,d);if(q.w<.5||r2>2.2)continue;ct*=1.-uCS*q.z*exp(-r2*2.6);}}
  if(uPool<.004)return ct;float zc=abs(p.y-${(FW/2).toFixed(2)}),xc=abs(p.x-60.);
  float b=(1.-.5*smoothstep(6.,${(FW/2).toFixed(2)},zc))*(1.-.72*smoothstep(${(FW/2).toFixed(2)},${(FW/2+18).toFixed(2)},zc));   // the hashes 1, the sidelines .5, beyond them dark
  b*=(1.-.26*smoothstep(42.,62.,xc))*(1.-.65*smoothstep(60.,76.,xc));   // the end zones dimmer, past the end lines dark
  float pl=0.;for(int i=0;i<4;i++){vec2 a=(p-vec2(22.+25.33*float(i),${(FW/2).toFixed(2)}))/vec2(14.,10.);pl+=exp(-dot(a,a));}b*=.9+.14*min(pl,1.);
  float sh=1.;if(uMS>.5){for(int i=0;i<24;i++){vec4 q=uPl[i];vec2 d=p-q.xy;if(q.w<.5||dot(d,d)>5.)continue;
      for(int j=0;j<3;j++){vec2 s=uLs[j].xy*uLs[j].z;float t=clamp(dot(d,s)/dot(s,s),0.,1.),r=length(d-s*t);sh*=1.-.34*(1.-smoothstep(.13-.05*t,.3-.1*t,r));}}}
  return mix(1.,b*sh,uPool)*ct;}`).replace('#include <opaque_fragment>','outgoingLight*=t3Pool(vPw);\n\t#include <opaque_fragment>')
    .replace('#include <map_fragment>','#include <map_fragment>\n\tif(uDetK>0.){float dd=texture2D(uDet,vPw*.4).g;if(uDQ>.5)dd=dd*.62+texture2D(uDet,vPw*.0883+.37).g*.38;diffuseColor.rgb*=mix(1.,.5+dd,uDetK);}')};
  m.customProgramCacheKey=()=>'t3pool';return m}
/* ---------- every frame: ease s toward the game state, then set everything from its keyframe ---------- */
function t3Tod(dt){const env=G3.env;if(!env)return null;t3TodColors();
  const tg=t3TodTarget();if(G3T.s==null||G3T.snap||G3T.env!==env||(tg<0)!==(G3T.s<0)){G3T.s=tg;G3T.snap=0;G3T.env=env;G3T.k=''}
  else{const d=tg-G3T.s;G3T.s+=Math.max(-dt*G3T.rate,Math.min(dt*G3T.rate,d))}
  const T=t3Key(G3T.s),wk=env.wk,wet=wk!=='dry',D=T.D,dim=wet?.62+.38*D:1;
  env.stage=T.dome?'day':t3StageOf(T.s);env.night=D>.75;
  G3.hemi.color.copy(T.h0);G3.hemi.groundColor.copy(T.h1);G3.hemi.intensity=T.hi*(wet?1.2:1);G3.sun.color.copy(T.kc);G3.sun.intensity=T.ki*dim;G3.R.toneMappingExposure=T.ex;G3.fill.intensity=T.f*dim;
  /* the key light follows the shot; its shadow box is fitted to the visible field (08v) or snapped to whole texels */
  const dx=T.dir.x,dy=T.dir.y,dz=T.dir.z,rl=Math.hypot(dz,dx)||1,rx=dz/rl,rz=-dx/rl,ux=dy*rz,uy=dz*rx-dx*rz,uz=-dy*rx,tx=G3.cs.x,tz=G3.cs.z;
  const F=typeof g3qShadowFit==='function'?g3qShadowFit(dx,dy,dz,rx,rz,ux,uy,uz):null;let X,Y,Z;
  if(F){X=F[0];Y=F[1];Z=F[2]}else{const q=2*G3SH.half/G3SH.map,a=tx*rx+tz*rz,b=tx*ux+tz*uz,da=Math.round(a/q)*q-a,db=Math.round(b/q)*q-b;X=tx+da*rx+db*ux;Y=db*uy;Z=tz+da*rz+db*uz}
  G3.sun.target.position.set(X,Y,Z);G3.sun.position.set(X+dx*160,Y+dy*160,Z+dz*160);G3.sun.target.updateMatrixWorld();
  /* fill: opposite the key by day; at night (and under a dome) a low back light from the far banks */
  const nb=T.dome?1:clamp((D-.3)/.5,0,1),ox=-dx*100,oz=-dz*100+40;G3.fill.target.position.set(tx,0,tz);
  G3.fill.position.set(tx+ox+(T3FD[0]*120-ox)*nb,60+(T3FD[1]*120-60)*nb,tz+oz+(T3FD[2]*120-oz)*nb);G3.fill.target.updateMatrixWorld();
  /* fog: the horizon's colour by day, near-black at night, grey in rain or snow */
  const fg=G3.scene.fog&&G3.scene.fog.isFog&&G3.scene.fog.t3?G3.scene.fog:(G3.scene.fog=Object.assign(new THREE.Fog('#a9c8ea',260,1500),{t3:1}));
  const nf=T.dome?0:clamp((D-.15)/.75,0,1);fg.color.copy(T.sky[1]);if(wet)fg.color.lerp(T3C.wet,1-nf*.6);fg.color.lerp(T3C.nfog,nf);
  if(T.dome)fg.color.copy(T3C.dfog);fg.near=(wet?150:260)+((wet?90:90)-(wet?150:260))*nf;fg.far=(wet?700:1500)+(520-(wet?700:1500))*nf;
  /* the sky dome and the sun's glow in it */
  const sk=env.sky&&env.sky.material.uniforms;if(sk){sk.cT.value.copy(T.sky[0]);sk.cH.value.copy(T.sky[1]);sk.cG.value.copy(T.sky[2]);if(sk.uSun){sk.uSun.value.copy(T.sun);sk.uSunC.value.copy(T3C.sunc).lerp(T3C.sunl,clamp((T.s-.3)/.4,0,1)).multiplyScalar(T.sunA*(wet?.25:1))}}
  T3POOL.value=T.dome?.3:clamp((D-.2)/.6,0,1);
  /* at night the key is one bank of several: its shadow is lighter and the others' shadows join it (turf only) */
  G3.sun.shadow.intensity=1-.4*nb;const ms=T3MS.uMS.value=!T.dome&&T3POOL.value>.3&&!(typeof GQ!=='undefined'&&GQ.id==='perf')?1:0;
  if(ms){const pl=T3MS.uPl.value,ps=typeof P!=='undefined'&&Array.isArray(P)?P:[];for(let i=0;i<24;i++){const q=ps[i];if(q&&isFinite(q.x)&&isFinite(q.y))pl[i].set(q.x,q.y,0,1);else pl[i].w=0}}
  /* the turf's sheen and the ground beyond it */
  if(env.field)env.field.material.roughness=env.o&&env.o.wet?.58:.92-.34*D;
  const tl=env.tl;if(tl){const k=1-.8*D;tl.conc.color.copy(tl.c0).multiplyScalar(k);tl.dark.color.copy(tl.c1).multiplyScalar(k);tl.seat.color.setScalar(k);
    tl.rib.emissiveIntensity=.45+1.15*D;tl.sui.emissiveIntensity=.15+.6*D;if(tl.ws)tl.ws.emissiveIntensity=.45+.8*D;tl.pbm.emissiveIntensity=.12+.68*D;tl.lpm.emissiveIntensity=.05+2.75*T.L;tl.glowM.opacity=Math.min(.95,T.L);
    /* the near upper deck shows in every shot but the TV ones; its fans go with it (the crowd's cut, as 08t-stadium3d's) */
    const cut=t3NearCut(),cu=env.crowd&&env.crowd.material.uniforms.uCut;tl.nearUp.visible=!cut;tl.nearLow.visible=cut;
    if(cu){const z0=BOWL.cz+BOWL.hz+.2,c=G3.cam.position,dz=Math.max(5,c.z-z0),dh=c.y-7;cu.value.set(cut?1:0,z0,dh/dz)}}
  if(env.og)env.og.color.copy(T3C.og0).lerp(T3C.og1,D);
  if(env.std3&&typeof s3Tod==='function')s3Tod(env.std3,T);
  if(typeof g3lTod==='function')g3lTod(T,env,wet);   // 08v-look: the Realistic look's light, sky light, haze, contact shadows
  return T}
const T3C={};
function t3TodColors(){if(T3C.wet)return;Object.assign(T3C,{wet:t3Col('#8a929c'),nfog:t3Col('#020308'),dfog:t3Col('#2b3038'),sunc:t3Col('#fff0d0'),sunl:t3Col('#ff8a3c'),og0:t3Col('#2a2e33'),og1:t3Col('#15171b')})}
/* the TV shots (and special teams) cut the near stands away; every other camera (replays, celebrations, the kick view,
   the flyovers) shows them */
function t3NearCut(){return (G3.mode==='tv'||G3.mode==='st')&&!G3.est}
/* replays and touchdowns (08t-view's cine shot): every other replay, and a touchdown whenever there is room, comes from
   the far side looking back at the near stands (shown in every shot but the TV ones); bz the ball's depth, r the radius */
function t3RevCam(cel,bz,r){G3MD.rv=(G3MD.rv||0)+1;return (cel||G3MD.rv%2===0)&&bz-r*.97>-4}
/* ---------- the crowd: mood → uniforms ---------- */
const G3MD={st:0,sta:0,sw:0,q:1,ea:0,t:0,mood:0};
function t3Mood(dt,now){const env=G3.env;if(!env)return;
  if(S.celebrate){if(S.userHome||S.neutral)G3.ex=Math.max(G3.ex,.6);else G3.exA=Math.max(G3.exA||0,.6)}G3.ex=Math.max(0,G3.ex-dt*.22);G3.exA=Math.max(0,(G3.exA||0)-dt*.22);
  /* twice a second: the situation */
  if(now-G3MD.t>500||G3MD.t>now){G3MD.t=now;const h=hostT(),on=offT()===h,ph=S.phase,snapish=ph==='presnap'||ph==='live'||ph==='wait',d3=!S.conv&&S.down>=3&&snapish,rz=!S.conv&&S.los>=90&&snapish;
    const hi=h===S.home?0:1,mar=(S.score[hi]||0)-(S.score[1-hi]||0),late=S.q>=4||S.ot,half2=S.q>=3||S.ot;
    let st=.1,sa=.06;
    if(d3){if(on){st=S.down===4?.7:.42;sa=S.down===4?.75:.6}else{st=S.down===4?.95:.85;sa=S.down===4?.7:.42}}
    if(rz){if(on)st=Math.max(st,.72);else sa=Math.max(sa,.72)}
    if(ph==='live'&&typeof ball!=='undefined'&&ball.state==='air'&&ball.z>5){st=Math.max(st,.75);sa=Math.max(sa,.6)}
    if(late&&Math.abs(mar)<=8){st=Math.min(1,st+.25);sa=Math.min(1,sa+.2)}
    /* momentum: the host's win probability against its own slow average (a drive, a stop, a takeaway lift it) */
    const wp=typeof winProbState==='function'?winProbState():.5,wh=h===S.home?wp:1-wp;G3MD.wf=G3MD.wf==null||G3MD.g!==S.game?wh:G3MD.wf+(wh-G3MD.wf)*.04;G3MD.g=S.game;
    const mom=clamp((wh-G3MD.wf)*5,-1,1);G3MD.mom=mom;
    /* the score: a big lead relaxes, a big deficit in the second half (or a lost cause) empties the voice */
    let q=1;if(half2&&mar<=-17)q=mar<=-24?.25:.45;else if(mar<=-21)q=.6;if(half2&&wh<.06)q=Math.min(q,.35);
    let qa=1;if(half2&&mar>=17)qa=mar>=24?.3:.5;
    st=clamp(st+.18*mom,0,1);sa=clamp(sa-.15*mom,0,1);
    G3MD.tst=st*(q<1?q*.6:1);G3MD.tsta=sa*qa;G3MD.q=q;G3MD.qa=qa;
    G3MD.tsw=((ph==='presnap'||ph==='wait'||ph==='dead'||ph==='pat')&&!d3?(mar>=0?.55:.25):.08)*q+Math.max(0,mom)*.35}
  const k=Math.min(1,dt*1.6);G3MD.st+=((G3MD.tst||0)-G3MD.st)*k;G3MD.sta+=((G3MD.tsta||0)-G3MD.sta)*k;G3MD.sw+=((G3MD.tsw||0)-G3MD.sw)*Math.min(1,dt*.8);
  /* an eruption stands everybody up on that side */
  const eh=G3.ex*(G3MD.q||1),ea=G3.exA;
  const set=(m,side)=>{if(!m)return;const u=m.material.uniforms;u.uT.value=now/1000;
    if(side){u.uJ.value=G3.ex*.8;u.uL.value=1;u.uN.value=0;if(u.uSt)u.uSt.value=1;if(u.uSta)u.uSta.value=1;if(u.uJa)u.uJa.value=G3.exA*.8;return}
    u.uJ.value=eh;if(u.uJa)u.uJa.value=ea;if(u.uSt){u.uSt.value=Math.max(G3MD.st,Math.min(1,eh*1.6));u.uSta.value=Math.max(G3MD.sta,Math.min(1,ea*1.6));u.uSw.value=G3MD.sw}
    const T=G3T.T,D=T?T.D:0;u.uL.value=(T&&T.dome?.92:1-.54*D)*(env.wk!=='dry'&&D<.5?.8+.4*D:1);u.uN.value=T&&T.dome?.25:D};
  set(env.crowd,false);set(env.side,true)}
/* scores and takeaways: the side that cheers them erupts, the other goes quiet */
if(typeof onFx==='function'){
  const who=e=>e&&e.team?(typeof hostT==='function'&&e.team===hostT()?1:-1):0;
  const erupt=(e,a)=>{const w=who(e);if(w>=0)G3.ex=Math.max(G3.ex||0,a);if(w<0){G3.exA=Math.max(G3.exA||0,a);G3.ex=Math.min(G3.ex||0,.06)}};
  onFx('td',e=>erupt(e,1));onFx('turnover',e=>erupt(e,.85));onFx('safety',e=>erupt(e,.8));
  onFx('roar',()=>{G3.ex=Math.max(G3.ex||0,.75)});onFx('fg',e=>{if(e&&e.good){const h=typeof offT==='function'&&typeof hostT==='function'&&offT()===hostT();if(h)G3.ex=Math.max(G3.ex||0,.7);else G3.exA=Math.max(G3.exA||0,.7)}});
  onFx('tackle',e=>{if(e&&e.big)G3.ex=Math.max(G3.ex||0,.4)})}
