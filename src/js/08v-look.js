/* =========================================================
   08v · Field look for the 3D view (Settings › Look › Field look, LG.settings.fieldLook):
   Realistic ('real', the default, also for saves made before the setting existed) · Broadcast ('bc', the original
   stylised look, unchanged). g3Real() is read wherever a look differs; 08t / 08u call the hooks below.
   REALISTIC
     grade    ACES filmic tone mapping (G3LP.real.tm: 'agx' switches to AgX) at its own exposure, white balance by the time
              of day, natural saturation (no extra boost), a light S-curve and lens vignette (08v-quality's grade with G3LGR);
              bloom only above display white: the light banks, their glows and specular glints
     light    image-based ambient from the sky: the live sky gradient (and the sun's glow), a speckled ring of stands,
              the turf's bounce and, after dark, the light banks, prefiltered with PMREM as scene.environment and re-made
              as the light moves (quantised, at most about once a second); the hemisphere light drops to a trace; the
              helmets reflect the same sky
     shadows  the sun's box fitted to the players (and the goalposts in view) inside the visible field (g3lCasters, 08v
              g3qShadowFit), so each shadow texel covers a fraction of the Broadcast fit's; soft contact shadows under
              every player in the turf shader (08t-light t3PoolMat, uCS)
     turf     natural greens with two-tone mowing stripes, colour drift and wear between the hashes and in the goal
              mouths, painted end zones with grass showing through, a worn team area with its box lines; a tiling
              grass-blade detail map (1k, 2k on Ultra; mipmaps and the preset's anisotropy) sampled at two scales over
              the turf and, fainter, through the paint, so lines and numbers read as paint on grass (rough, not glowing)
     players  jersey mesh roughness .82 with a cloth sheen, pants a slight sheen, warmer skin (a scatter tint on skin
              texels), helmets clearcoated with sky reflections, metal facemasks (g3lAth on 08u's team materials)
     stadium  warm concrete with a cast-in grain, metal light towers, seats that vary seat to seat, a crowd in team
              colours mixed with everyday clothes (and per-fan brightness), light haze on the far stands and beyond
     camera   a longer lens from lower (the TV rig's distance × 1.16, pitch −2.5°; portrait × 1.1, −3°) and a touch more
              smoothing; depth of field on replays, focused on the play (08v pipeline pass, Balanced and Ultra)
   QUALITY  the 08v presets scale it: Performance keeps the grade, the sky light, the turf and contact shadows and drops
     the cloth sheen, the second detail octave and replay depth of field; Ultra doubles the detail map.
   ========================================================= */
const G3L={id:'',env:null,envK:'',envT:0,envS:-9,pm:null,es:null,det:null,detQ:0,conc:null,n:0};
const G3LP={real:{tm:'aces',ex:.9,hemi:.2,ei:.65,pitch:[-2.5,-3],dist:[1.16,1.1],sm:1.12}};
function g3lWant(){const v=typeof LG!=='undefined'&&LG&&LG.settings?LG.settings.fieldLook:'';return v==='bc'?'bc':'real'}
function g3Real(){return g3lWant()==='real'}
/* Settings › Look (the card the menu style shares) */
if(typeof SETTINGS_EXTRA!=='undefined')SETTINGS_EXTRA.push({card:'Look',key:'fieldLook',label:'Field look',opts:[['real','Realistic'],['bc','Broadcast']],def:'real',when:()=>typeof G2D==='undefined'||G2D!=='nogl',
  note:'Realistic: natural light and color, soft shadows, real grass. Broadcast: the bright, stylized TV look.',after:()=>{if(typeof g3lSync==='function')g3lSync()}});
/* QA / console: g3Look('bc') · g3Look('real') */
function g3Look(id){if(LG&&LG.settings)LG.settings.fieldLook=id==='bc'?'bc':'real';g3lSync();return g3lStats()}
/* every frame (08t-view draw3D) and on a Settings change: apply the renderer-level parts when the look changes; the
   stadium and turf follow through the env key (08t-scene t3EnvKey), the athletes are rebuilt here */
function g3lSync(){const want=g3lWant();if(want===G3L.id||!G3.R)return;G3L.id=want;G3L.n++;const R=G3.R,real=want==='real';
  R.toneMapping=real&&G3LP.real.tm==='agx'?THREE.AgXToneMapping:THREE.ACESFilmicToneMapping;
  if(!real){if(G3.scene.environment===G3L.env)G3.scene.environment=null;G3.scene.environmentIntensity=1}
  G3L.envK='';if(typeof GQ!=='undefined'){GQ.stage='';GQ.fit.ha=GQ.fit.hb=0}
  /* athletes built in the other look (also by 08w's covered prewarm, before the first frame synced) are rebuilt */
  if(typeof ath3dReset==='function'&&typeof A3!=='undefined'&&[...A3.teams.values()].some(e=>!!e.g3l!==real)){try{ath3dReset()}catch(e){}G3.warm=-1}}
function g3lStats(){const R=G3.R,sc=G3.scene;return {look:g3lWant(),applied:G3L.id,tm:R?R.toneMapping:-1,filmic:R?R.toneMapping===THREE.ACESFilmicToneMapping||R.toneMapping===THREE.AgXToneMapping:false,ex:R?+R.toneMappingExposure.toFixed(3):0,
  grade:typeof GQGR!=='undefined'&&g3lGrades()===GQGR?'bc':'real',
  env:!!(sc&&sc.environment),envN:G3L.n,shadow:G3.sun?{map:G3.sun.shadow.mapSize.x,half:[G3.sun.shadow.camera.right,G3.sun.shadow.camera.top],type:R.shadowMap.type}:null,
  contact:typeof T3MS!=='undefined'?+T3MS.uCS.value.toFixed(2):0,det:!!G3L.det,dof:typeof GQPP!=='undefined'&&GQPP.df?!!GQPP.df.enabled:false}}

/* ---------- light: called at the end of 08t-light t3Tod ---------- */
const G3LGR={day:{wb:[1,1,1.01],con:.08,sat:1.02,lift:0,vig:.14,th:.975,bs:.05},
  late:{wb:[1.03,1,.96],con:.08,sat:1.03,lift:0,vig:.14,th:.975,bs:.06},
  sunset:{wb:[1.05,.995,.935],con:.1,sat:1.04,lift:.002,vig:.12,th:.95,bs:.1},
  night:{wb:[.985,1,1.02],con:.12,sat:1.02,lift:0,vig:.12,th:.9,bs:.26},
  dome:{wb:[1.01,1,.985],con:.08,sat:1.02,lift:0,vig:.1,th:.95,bs:.1}};
function g3lGrades(){return g3Real()?G3LGR:GQGR}
const G3LC={};
function g3lTod(T,env,wet){const sc=G3.scene,real=g3Real();
  if(typeof T3MS!=='undefined'){T3MS.uCS.value=real?(T.dome?.4:.46-.12*T.D):0;T3MS.uDQ.value=typeof GQ!=='undefined'&&GQ.id==='perf'?0:1}
  if(!real){if(sc.environment&&sc.environment===G3L.env)sc.environment=null;return}
  const LP=G3LP.real,D=T.D;if(!G3LC.hz)Object.assign(G3LC,{hz:t3Col('#c9d3de'),nt:t3Col('#05070c'),wt:t3Col('#9aa2ab')});
  G3.R.toneMappingExposure=T.ex*LP.ex*(wet?.94:1);G3.hemi.intensity*=LP.hemi;
  sc.environment=g3lEnv(T,env,wet);sc.environmentIntensity=LP.ei*(T.dome?.9:1-.45*D);
  /* haze: the horizon's colour by day (greyer in rain or snow), black at night; linear fog that starts at the camera */
  const fg=sc.fog;if(fg&&fg.isFog){const nf=T.dome?0:clamp((D-.15)/.75,0,1);fg.color.copy(T.sky[1]).lerp(G3LC.hz,.45);if(wet)fg.color.lerp(G3LC.wt,.6);fg.color.lerp(G3LC.nt,nf);
    fg.near=wet?30:60;fg.far=(wet?1100:2600)+(2000-(wet?1100:2600))*nf}
  const cu=env.crowd&&env.crowd.material.uniforms;if(cu&&cu.uHz&&fg&&fg.isFog){cu.uHz.value.set(fg.color.r,fg.color.g,fg.color.b,1);cu.uHzR.value.set(fg.near,fg.far)}
  /* contact shadows: every player's spot on the turf (fading as he leaves the ground) */
  const pl=T3MS.uPl.value,ps=typeof P!=='undefined'&&Array.isArray(P)?P:[];
  for(let i=0;i<24;i++){const q=ps[i];if(q&&isFinite(q.x)&&isFinite(q.y))pl[i].set(q.x,q.y,clamp(1-(q.z||0)/1.4,0,1),1);else pl[i].w=0}
  const tl=env.tl;if(tl&&tl.metal)tl.metal.color.copy(tl.mc).multiplyScalar(1-.8*D);
  if(env.field)env.field.material.roughness=env.o&&env.o.wet?.55:.95-.2*D}   // grass keeps a soft sheen under the lights, never a gloss
/* the sky light: a small scene (the live sky's shader with its colours, a ring of stands, the turf, the light banks)
   rendered into a PMREM; re-made when the light has moved a step (at once on a jump), the old one disposed */
function g3lEnv(T,env,wet){const k=(T.dome?'d':Math.round(T.s*24))+(wet?'w':'')+(env.night?'n':''),now=performance.now();
  if(G3L.env&&k===G3L.envK)return G3L.env;
  const jump=!G3L.env||!!T.dome!==!!G3L.envD||wet!==!!G3L.envW||Math.abs(T.s-G3L.envS)>.12;
  if(G3L.env&&!jump&&now-G3L.envT<1200)return G3L.env;
  try{const es=g3lEnvScene(),sk=env.sky&&env.sky.material.uniforms,u=es.sky.material.uniforms;
    if(sk)for(const n of ['cT','cH','cG','uSun','uSunC'])u[n].value.copy(sk[n].value);
    const D=T.D,L=T.L,lit=1-.85*D,turf=G3LC.tf||(G3LC.tf=t3Col('#46672f'));
    es.gm.color.copy(turf).multiplyScalar((T.ki*Math.max(.15,T.dir.y)*.55+T.hi*.5)*lit+(T.dome?.6:L*.5));
    es.sm.color.setRGB(.34,.33,.32).multiplyScalar((.55+.45*T.hi)*lit+(T.dome?.25:L*.12));
    es.lm.color.setScalar(T.dome?4:L*7);es.banks.visible=T.dome||L>.05;
    G3L.pm=G3L.pm||new THREE.PMREMGenerator(G3.R);const rt=G3L.pm.fromScene(es.sc,0,.1,400),old=G3L.rt;
    G3L.rt=rt;G3L.env=rt.texture;G3L.envK=k;G3L.envT=now;G3L.envS=T.s;G3L.envD=!!T.dome;G3L.envW=wet;if(old)old.dispose();
    if(typeof A3!=='undefined')for(const e of A3.teams.values())if(e.mh&&e.g3l){e.mh.envMap=G3L.env}
  }catch(e){console.warn('g3lEnv',e);G3L.envK=k}
  return G3L.env}
function g3lEnvScene(){if(G3L.es)return G3L.es;const sc=new THREE.Scene(),sky=t3Sky('day');sky.geometry.dispose();sky.geometry=new THREE.SphereGeometry(300,48,24);sc.add(sky);
  /* the stands: a ring from the horizon up to about 24°, speckled (people, seats, aisles) */
  const rg=new THREE.CylinderGeometry(120,120,52,96,8,true),n=rg.attributes.position.count,col=new Float32Array(n*3),r=t3Rng(5);
  for(let i=0;i<n;i++){const v=.55+r()*.7;col[i*3]=v*(.95+r()*.15);col[i*3+1]=v;col[i*3+2]=v*(.9+r()*.12)}
  rg.setAttribute('color',new THREE.BufferAttribute(col,3));rg.translate(0,22,0);const sm=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide});sc.add(new THREE.Mesh(rg,sm));
  const gd=new THREE.CircleGeometry(200,24);gd.rotateX(-Math.PI/2);gd.translate(0,-4,0);const gm=new THREE.MeshBasicMaterial({color:'#46672f'});sc.add(new THREE.Mesh(gd,gm));
  const banks=new THREE.Group(),lm=new THREE.MeshBasicMaterial({color:'#ffffff'}),bg=new THREE.BoxGeometry(22,7,1);
  for(let j=0;j<8;j++){const a=j/8*Math.PI*2+.39,b=new THREE.Mesh(bg,lm);b.position.set(Math.cos(a)*110,62,Math.sin(a)*110);b.lookAt(0,0,0);banks.add(b)}sc.add(banks);
  G3L.es={sc,sky,sm,gm,lm,banks};return G3L.es}

/* ---------- shadows: the casters' box for 08v g3qShadowFit (x0, x1, z0, z1) ---------- */
function g3lCasters(){if(!g3Real()||typeof P==='undefined'||!P.length)return null;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const p of P){if(!isFinite(p.x)||!isFinite(p.y))continue;if(p.x<x0)x0=p.x;if(p.x>x1)x1=p.x;if(p.y<z0)z0=p.y;if(p.y>z1)z1=p.y}
  if(typeof ball!=='undefined'&&isFinite(ball.x)){x0=Math.min(x0,ball.x);x1=Math.max(x1,ball.x);z0=Math.min(z0,ball.y);z1=Math.max(z1,ball.y)}
  if(x0>x1)return null;const c=G3.cs;if(c&&c.x-c.w*.8<4){x0=Math.min(x0,-3)}if(c&&c.x+c.w*.8>116){x1=Math.max(x1,123)}
  if(x0<4||x1>116){z0=Math.min(z0,CEN-4);z1=Math.max(z1,CEN+4)}
  return [x0-7,x1+7,z0-6,z1+6]}

/* ---------- turf ---------- */
/* a natural grass hue for a design's turf colour: hue near 95°, saturation and lightness held in grass's range */
function g3lNat(hex){const c=t3Col(hex),h={};c.getHSL(h,THREE.SRGBColorSpace);const o=new THREE.Color();o.setHSL(clamp(h.h,.25,.3),clamp(h.s,.42,.5),clamp(h.l,.31,.35),THREE.SRGBColorSpace);return '#'+o.getHexString(THREE.SRGBColorSpace)}
/* value noise on a wrapped grid (n×m cells), bilinear */
function g3lNoise(n,m,seed){const r=t3Rng(seed),a=new Float32Array(n*m);for(let i=0;i<a.length;i++)a[i]=r();
  return (x,y)=>{x=(x%n+n)%n;y=(y%m+m)%m;const i=x|0,j=y|0,fx=x-i,fy=y-j,i1=(i+1)%n,j1=(j+1)%m,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const v0=a[j*n+i]+(a[j*n+i1]-a[j*n+i])*sx,v1=a[j1*n+i]+(a[j1*n+i1]-a[j1*n+i])*sx;return v0+(v1-v0)*sy}}
function g3lTurf(o){
  const p=T3F.ppy,w=Math.round((T3F.x1-T3F.x0)*p),h=Math.round((T3F.y1-T3F.y0)*p),cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d'),X=x=>(x-T3F.x0)*p,Y=y=>(y-T3F.y0)*p,sd=o.sd,tf=sd&&sd.tf,art=sd&&!sd.gr&&!tf;
  const base=t3Col(tf?g3lNat(tf):art?'#3f7a33':'#427a2e'),hx=c=>[Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255)],sr=new THREE.Color().copy(base).convertLinearToSRGB(),B=hx(sr);
  /* the paint layer: end zones (the host's colour or the design's, its pattern), the 6-ft border, the team areas' box lines */
  const pc=document.createElement('canvas');pc.width=w;pc.height=h;const q=pc.getContext('2d');
  const ezs=sd&&sd.ez||'',ezc=sd&&sd.ezc||'',grn=!o.bowl&&!!ezc&&t3Green(ezc),ez=o.bowl?o.bowl.ez:ezc&&!grn?ezc:o.host.c1;
  if(!grn){q.fillStyle=ez;q.fillRect(X(0),Y(0),10*p,FW*p);q.fillRect(X(110),Y(0),10*p,FW*p)}
  if(ezs==='diagonal')for(const x0 of [0,110]){q.save();q.beginPath();q.rect(X(x0),Y(0),10*p,FW*p);q.clip();q.strokeStyle=lum(ez)>.7?shade(o.host.c1,-.1):'rgba(236,234,226,.92)';q.lineWidth=.45*p;
    for(let k=-12;k<FW+12;k+=3.2){q.beginPath();q.moveTo(X(x0),Y(k));q.lineTo(X(x0+10),Y(k+(x0?-10:10)));q.stroke()}q.restore()}
  if(sd&&(ezs==='checker'||!ezs&&sd.has('checker'))){const s=10/3;q.fillStyle='#E9E8E0';for(const x0 of [0,110])for(let i=0;i<3;i++)for(let j=0;j<16;j++)if((i+j)%2)q.fillRect(X(x0+i*s),Y(j*s),s*p+1,Math.min(s,FW-j*s)*p+1)}
  q.fillStyle='#E6E6DE';q.fillRect(X(-2),Y(-2),124*p,2*p);q.fillRect(X(-2),Y(FW),124*p,2*p);q.fillRect(X(-2),Y(-2),2*p,(FW+4)*p);q.fillRect(X(120),Y(-2),2*p,(FW+4)*p);
  /* the coaches' box: a line 4 yd off each sideline between the 25s, closed at the 25s back to the team area */
  q.fillStyle='rgba(230,230,222,.9)';for(const [y,d] of [[-4.1,-1],[FW+4.1,1]]){q.fillRect(X(35),Y(y)-.06*p,50*p,.12*p);for(const x of [35,85])q.fillRect(X(x)-.06*p,Y(Math.min(y,y+d*8)),.12*p,8*p)}
  const pd=q.getImageData(0,0,w,h).data;
  /* the grass, pixel by pixel: mowing stripes (5 yd, continuing faintly past the sidelines), a slow drift of hue and
     tone, fine mottling, wear between the hashes (bare, dry patches thickest between the 30s) and in the goal mouths,
     the team areas trampled; paint over it lets a little grass show through */
  const id=g.createImageData(w,h),d=id.data,N1=g3lNoise(64,36,3),N2=g3lNoise(128,72,9),N3=g3lNoise(256,144,17),r=t3Rng(7),snow=o.snow,wet=o.wet;
  const dry=[58,74,34],dirt=[84,72,46],sk=wet?.84:1;
  for(let j=0;j<h;j++){const y=T3F.y0+(j+.5)/p,inY=y>=0&&y<=FW,hz=Math.max(0,1-Math.max(0,Math.abs(y-CEN)-3.1)/3.4),side=y<-4.4||y>FW+4.4?1:0,tA=y<-4.4&&y>-12.5||y>FW+4.4&&y<FW+12.5;
    for(let i=0;i<w;i++){const x=T3F.x0+(i+.5)/p,k=(j*w+i)*4;
      const band=Math.floor((x-10)/5),stripe=(band%2+2)%2?1:-1,inX=x>=10&&x<=110,sA=inX&&inY?1:.35;
      const n1=N1(x/2.4,y/2.4),n2=N2(x/.9,y/.9),n3=N3(x/.25,y/.25);
      let l=1+stripe*.11*sA+(n1-.5)*.12+(n2-.5)*.07+(n3-.5)*.06,hue=(n1-.5)*.16+(N2(x/7+40,y/7)-.5)*.1;
      let R=B[0]*l*(1+hue*.9),G=B[1]*l,Bc=B[2]*l*(1-hue*.6);
      /* wear */
      let wr=0;if(inY&&x>14&&x<106)wr=hz*Math.max(0,1-Math.abs(x-60)/42)*.95;if(Math.abs(y-CEN)<5.5&&(Math.abs(x-12)<5||Math.abs(x-108)<5))wr=Math.max(wr,.7*(1-Math.abs(y-CEN)/5.5));
      if(tA&&x>33&&x<87)wr=Math.max(wr,.45);if(art||tf&&!sd.gr)wr*=.25;
      if(wr>0){const m=clamp((N2(x/1.1+9,y/1.1)*.55+n3*.45-1+wr*.8)*2.2,0,1)*wr;const dc=m>.72?dirt:dry,f=m*.42;R+=(dc[0]-R)*f;G+=(dc[1]-G)*f;Bc+=(dc[2]-Bc)*f}
      if(side&&!tA){R*=.94;G*=.95;Bc*=.94}
      R*=sk;G*=sk*1.02;Bc*=sk;
      /* paint */
      const a=pd[k+3]/255;if(a>0){const pl=.9+n3*.12,cov=a*clamp(.86+(n2-.5)*.25+(n3-.5)*.2,0,1);R+=(pd[k]*pl-R)*cov;G+=(pd[k+1]*pl-G)*cov;Bc+=(pd[k+2]*pl-Bc)*cov}
      if(snow){const s=clamp(.9+(n1-.5)*.16+(n2-.5)*.2+(n3-.5)*.34-(inY&&inX?hz*.5*Math.max(0,1-Math.abs(x-60)/45)*(.6+n2*.8):0),0,1)*.96;R+=(232-R)*s;G+=(237-G)*s;Bc+=(244-Bc)*s}
      d[k]=R;d[k+1]=G;d[k+2]=Bc;d[k+3]=255}}
  g.putImageData(id,0,0);return cv}
/* the grass-blade detail map (grey, tiling): short strokes in every direction, clumps and thatch; mipmapped and
   anisotropic, shared by every stadium (the turf's colour and bump, the paint's grain) */
function g3lDetail(){const qn=typeof GQ!=='undefined'&&GQ.id==='ultra'?2:1;if(G3L.det&&G3L.detQ===qn)return G3L.det;if(G3L.det)G3L.det.dispose();
  const n=1024*qn,cv=document.createElement('canvas');cv.width=cv.height=n;const g=cv.getContext('2d'),r=t3Rng(23),s=qn;
  g.fillStyle='#7c7c7c';g.fillRect(0,0,n,n);
  for(let i=0;i<260;i++){const x=r()*n,y=r()*n,rr=(10+r()*40)*s,v=110+r()*40|0;g.fillStyle=`rgba(${v},${v},${v},.22)`;for(const [ox,oy] of [[0,0],[n,0],[-n,0],[0,n],[0,-n]]){g.beginPath();g.ellipse(x+ox,y+oy,rr,rr*.8,0,0,7);g.fill()}}
  g.lineCap='round';for(let i=0;i<52000*qn*qn;i++){const x=r()*n,y=r()*n,a=r()*Math.PI*2,L=(3+r()*7)*s,v=r()<.5?60+r()*70|0:150+r()*95|0;g.strokeStyle=`rgb(${v},${v},${v})`;g.lineWidth=(.7+r()*1.1)*s;
    const dx=Math.cos(a)*L,dy=Math.sin(a)*L,ox=x<L?n:x>n-L?-n:0,oy=y<L?n:y>n-L?-n:0;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);if(ox){g.moveTo(x+ox,y);g.lineTo(x+ox+dx,y+dy)}if(oy){g.moveTo(x,y+oy);g.lineTo(x+dx,y+oy+dy)}g.stroke()}
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=G3.aniso||4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.colorSpace=THREE.NoColorSpace;
  G3L.det=t;G3L.detQ=qn;return t}
/* 08t-scene t3Build: the turf material and the paint in this look; returns the detail strengths for t3PoolMat */
function g3lField(o,field,lines,decs){if(!g3Real())return;const det=g3lDetail();T3MS.uDet.value=det;
  const fm=field.material;fm.bumpMap=det;det.repeat.set((T3F.x1-T3F.x0)/2.5,(T3F.y1-T3F.y0)/2.5);fm.bumpScale=o.snow?.5:1.5;fm.roughness=o.wet?.55:.95;fm.userData.t3dk.value=o.snow?.45:1;fm.needsUpdate=true;
  for(const m of [lines.material]){m.color.set(o.snow?'#f2f4f6':'#dedfd8');m.roughness=.92;m.userData.t3dk.value=.5}
  for(const m of decs){m.color.set('#e8e8e2');m.roughness=.92;m.userData.t3dk.value=.42}}

/* ---------- stadium: concrete grain on the structure, seats, crowd colours ---------- */
function g3lConcTex(){if(G3L.conc)return G3L.conc;const n=256,cv=document.createElement('canvas');cv.width=cv.height=n;const g=cv.getContext('2d'),r=t3Rng(41),N=g3lNoise(16,16,4),M=g3lNoise(64,64,8),id=g.createImageData(n,n),d=id.data;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=150+(N(i/16,j/16)-.5)*60+(M(i/4,j/4)-.5)*34+(r()-.5)*26,k=(j*n+i)*4;d[k]=d[k+1]=d[k+2]=clamp(v,0,255);d[k+3]=255}
  g.putImageData(id,0,0);const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=G3.aniso||4;G3L.conc=t;return t}
/* structure materials (concrete, facades): a world-space grain (two projections blended by the normal) and warmer greys */
function g3lConc(m,k){if(!g3Real())return m;const tx=g3lConcTex(),ob=m.onBeforeCompile;
  m.onBeforeCompile=(sh,r)=>{if(ob)ob(sh,r);sh.uniforms.uConc={value:tx};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCw;varying vec3 vCn;').replace('#include <project_vertex>','#include <project_vertex>\n\tvCw=(modelMatrix*vec4(transformed,1.)).xyz;vCn=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCw;varying vec3 vCn;uniform sampler2D uConc;').replace('#include <map_fragment>',`#include <map_fragment>
	{vec3 an=abs(vCn);float cg=mix(texture2D(uConc,vCw.xz*.09).g,mix(texture2D(uConc,vCw.xy*.09).g,texture2D(uConc,vCw.zy*.09).g,an.x/(an.x+an.z+1e-3)),1.-an.y/(an.x+an.y+an.z+1e-3));
	float cw=texture2D(uConc,vCw.xz*.011+vCw.y*.006+.5).g;diffuseColor.rgb*=mix(1.,(.62+.75*cg)*(.78+.42*cw),${(k==null?1:k).toFixed(2)})*vec3(1.05,1.,.93);}`)};
  m.customProgramCacheKey=()=>'g3lConc'+(k==null?1:k)+(ob?'+'+ob.toString().length:'');return m}
/* a v3 model's outer walls (08t-stadium3m s3FacCv, the model's style and colours) at twice the resolution with real
   relief: piers at every bay edge (lit face, shadowed side), a dark recessed concourse band on each level, weathering
   streaks under the openings, brick / panel variation; plus a height map (piers up, openings and the band down) used as
   the bump map. Glass curtain walls keep their own look. */
function g3lFac(M){const st=M.ext.st,src=s3FacCv(M);if(st==='glass')return {cv:src,h:null};const W=1024,H=512,bw=W/3,sh=H/2,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const g=cv.getContext('2d'),r=t3Rng(st.length*17+5),c=M.ext.c,hc=document.createElement('canvas');hc.width=W;hc.height=H;const h=hc.getContext('2d');
  g.drawImage(src,0,0,W,H);
  for(let i=0;i<7000;i++){g.fillStyle=r()<.5?'rgba(255,245,230,.06)':'rgba(20,12,6,.08)';g.fillRect(r()*W|0,r()*H|0,3+r()*9|0,2+r()*4|0)}
  for(let i=0;i<46;i++){const x=r()*W,y=r()*H,w=3+r()*10,gr=g.createLinearGradient(0,y,0,y+40+r()*90);gr.addColorStop(0,'rgba(18,14,10,.2)');gr.addColorStop(1,'rgba(18,14,10,0)');g.fillStyle=gr;g.fillRect(x,y,w,130)}
  /* the height map starts from the wall's own luminance (openings dark = recessed) */
  h.filter='grayscale(1) contrast(1.5)';h.drawImage(cv,0,0);h.filter='none';
  const pier=(x,w)=>{const gr=g.createLinearGradient(x,0,x+w,0);gr.addColorStop(0,shade(c,.1));gr.addColorStop(.7,shade(c,.02));gr.addColorStop(1,shade(c,-.2));g.fillStyle=gr;g.fillRect(x,0,w,H);
    g.fillStyle='rgba(0,0,0,.38)';g.fillRect(x+w,0,7,H);g.fillStyle='rgba(255,250,240,.14)';g.fillRect(x,0,2,H);h.fillStyle='#f0f0f0';h.fillRect(x,0,w,H);h.fillStyle='#202020';h.fillRect(x+w,0,4,H)};
  for(let i=0;i<=3;i++)pier(i*bw-14,28);
  for(const y of [sh-13,H-13]){g.fillStyle='#1c1f23';g.fillRect(0,y,W,24);g.fillStyle='rgba(255,250,240,.18)';g.fillRect(0,y-3,W,3);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,y+24,W,5);h.fillStyle='#000';h.fillRect(0,y,W,24);h.fillStyle='#fff';h.fillRect(0,y-3,W,3)}
  return {cv,h:hc}}
/* the establishing flyover (08t-view g3EstCam) in this look: [radius ×, height ×, at least × the stands' height] */
function g3lEst(){return g3Real()?[.84,1.5,1.9]:null}
/* seats vary seat to seat (sun-faded, newer, darker): a jitter per small cell of a seat canvas */
function g3lSeats(cv,cw,ch){if(!g3Real())return cv;const g=cv.getContext('2d'),w=cv.width,h=cv.height,id=g.getImageData(0,0,w,h),d=id.data,r=t3Rng(w*7+h);cw=cw||4;ch=ch||4;
  for(let y=0;y<h;y+=ch)for(let x=0;x<w;x+=cw){const f=.8+r()*.32,fade=r()<.12?.18:0;for(let j=y;j<Math.min(h,y+ch);j++)for(let i=x;i<Math.min(w,x+cw);i++){const k=(j*w+i)*4;for(let c=0;c<3;c++)d[k+c]=clamp(d[k+c]*f+(200-d[k+c])*fade,0,255)}}
  g.putImageData(id,0,0);return cv}
/* a fan's shirt: team colours mixed with everyday clothes, every fan a little lighter or darker (kind 1 the students) */
const G3LCL=['#1c1e22','#2b2e34','#41454c','#62676e','#8d9198','#c4c6c9','#e9e7e1','#26395a','#34496c','#4d6283','#5e4330','#7f6247','#a8936f','#6d2a27','#2f4836','#5a6148','#3d3148','#946f4f','#b8463c','#3f6f8f'].map(h=>t3Col(h));
let G3LT=null;
function g3lFan(col,r,kind){if(!g3Real())return col;const o=G3LT||(G3LT=new THREE.Color()),q=r();
  if(q<(kind===1?.1:.42))o.copy(G3LCL[r()*G3LCL.length|0]);else o.copy(col);const f=.8+r()*.32;return o.multiplyScalar(f)}

/* ---------- athletes (08u a3TmMake): cloth, skin, helmets ---------- */
function g3lRough(){if(G3L.rough)return G3L.rough;const [cv,g]=a3Cv(128,128),RG=A3_RG,q=r=>[r[0]/4,r[1]/4,r[2]/4,r[3]/4],f=(v,r)=>a3Fill(g,`rgb(${v},${v},${v})`,q(r));
  g.fillStyle='rgb(209,209,209)';g.fillRect(0,0,128,128);f(178,RG.SHO);f(150,RG.PAN);f(217,RG.SOK);f(107,RG.CLT);f(150,RG.GLV);for(const r of A3_SLV)f(150,r);for(const k in A3_GC)f(178,A3_GC[k]);
  for(let i=0;i<4;i++){f(128,a3SKA(i));f(128,a3SKF(i));for(const v of [1,2])f(128,a3FV(i,v))}for(const k of [0,1]){f(128,a3XA(k));f(128,a3XF(k))}
  const t=new THREE.CanvasTexture(cv);t.anisotropy=A3.an||4;G3L.rough=t;return t}
/* sheen amount on the same layout: the jersey's mesh, more on the pants, none on skin */
function g3lSheen(){if(G3L.shn)return G3L.shn;const [cv,g]=a3Cv(128,128),RG=A3_RG,q=r=>[r[0]/4,r[1]/4,r[2]/4,r[3]/4],f=(v,r)=>a3Fill(g,`rgb(${v},${v},${v})`,q(r));
  g.fillStyle='rgb(120,120,120)';g.fillRect(0,0,128,128);f(150,RG.PAN);f(90,RG.SHO);f(40,RG.CLT);f(70,RG.GLV);for(let i=0;i<4;i++){f(0,a3SKA(i));f(0,a3SKF(i));for(const v of [1,2])f(0,a3FV(i,v))}for(const k of [0,1]){f(0,a3XA(k));f(0,a3XF(k))}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=A3.an||4;G3L.shn=t;return t}
/* helmet roughness (G) and metalness (B) on the helmet atlas layout, per finish: the shell as the finish, the facemask bare metal */
function g3lHelm(hf,HF){const K=G3L.hm||(G3L.hm={});if(K[hf])return K[hf];const [cv,g]=a3Cv(64,64),q=r=>[r[0]/4,r[1]/4,r[2]/4,r[3]/4],f=(ro,me,r)=>a3Fill(g,`rgb(0,${Math.round(ro*255)},${Math.round(me*255)})`,q(r)),RG=A3_RG;
  g.fillStyle=`rgb(0,${Math.round(HF[0]*255)},${Math.round(HF[1]*255)})`;g.fillRect(0,0,64,64);f(.3,.85,RG.FM);f(.06,.15,RG.VIS);f(.06,.15,A3_VC);f(.06,.15,A3_VI);f(.62,0,RG.CS);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;K[hf]=t;return t}
/* skin texels (roughness exactly .5 in g3lRough) get a warm scatter: light that went in comes out redder */
const G3LSK=`#include <opaque_fragment>`;
function g3lSkin(sh){sh.fragmentShader=sh.fragmentShader.replace(G3LSK,`{float a3sk=1.-smoothstep(.012,.03,abs(roughnessFactor-.5));
	outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.05,.985,.95),a3sk)+(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*vec3(.16,.05,.018)*a3sk;}
	${G3LSK}`)}
function g3lAth(e,T,hf,HF){if(!g3Real())return;const hi=A3.det>=1,old=e.mb;
  const mb=hi?new THREE.MeshPhysicalMaterial({map:T.body,roughness:1,metalness:0,sheen:1,sheenRoughness:.55,sheenColor:new THREE.Color(1,1,1),sheenColorMap:g3lSheen()}):new THREE.MeshStandardMaterial({map:T.body,roughness:1,metalness:0});
  mb.roughnessMap=g3lRough();mb.onBeforeCompile=sh=>{a3Patch(sh);g3lSkin(sh)};mb.customProgramCacheKey=()=>'g3lBody'+(hi?1:0);e.mb=mb;if(old)old.dispose();
  const h=e.mh,t=g3lHelm(hf,HF);h.roughnessMap=t;h.metalnessMap=t;h.roughness=1;h.metalness=1;h.clearcoat=hf==='m'?0:1;h.clearcoatRoughness=.035;
  h.envMap=G3L.env||h.envMap;h.envMapIntensity=hf==='m'?.7:1.05;h.needsUpdate=true;e.g3l=1}

/* ---------- camera (08t-view g3Camera): [pitch +°, distance ×, smoothing ×] ---------- */
function g3lCam(port){if(!g3Real())return null;const P=G3LP.real,o=port?1:0;return [P.pitch[o],P.dist[o],P.sm]}

/* ---------- depth of field on replays (08v pipeline: a pass after the scene, Balanced and Ultra) ---------- */
function g3lDofOn(){return g3Real()&&typeof GQ!=='undefined'&&GQ.id!=='perf'&&G3.mode==='cine'&&S.phase==='replay'}
const G3LDOF=`uniform sampler2D tColor,tDepth;uniform vec2 uRes;uniform float uFocus,uK,uMaxR,uNear,uFar;varying vec2 vUv;
float lin(float d){return uNear*uFar/(uFar-d*(uFar-uNear));}
float coc(float z){return clamp(abs(z-uFocus)/z*uK,0.,1.)*uMaxR;}
void main(){vec4 c0=texture2D(tColor,vUv);float z0=lin(texture2D(tDepth,vUv).x),r0=coc(z0);
  if(r0<.6){gl_FragColor=c0;return;}
  vec3 acc=c0.rgb;float ws=1.;
  for(int i=0;i<24;i++){float fi=float(i)+.5,rr=sqrt(fi/24.)*r0,a=fi*2.39996;vec2 uv=vUv+vec2(cos(a),sin(a))*rr/uRes;
    float zs=lin(texture2D(tDepth,uv).x),w=zs<z0?smoothstep(rr-1.5,rr+.5,coc(zs)):1.;acc+=texture2D(tColor,uv).rgb*w;ws+=w;}
  gl_FragColor=vec4(acc/ws,c0.a);}`;
function g3lDofPass(){const A=THREE.Addons,m=new THREE.ShaderMaterial({uniforms:{tColor:{value:null},tDepth:{value:null},uRes:{value:new THREE.Vector2(1,1)},uFocus:{value:16},uK:{value:1.3},uMaxR:{value:6},uNear:{value:1.5},uFar:{value:4200}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:G3LDOF,depthTest:false,depthWrite:false});
  const q=new A.FullScreenQuad(m);
  return {enabled:false,needsSwap:true,clear:false,renderToScreen:false,m,q,w:1,h:1,setSize(w,h){this.w=w;this.h=h},
    render(R,wb,rb){const u=m.uniforms,c=G3.cam;if(!rb.depthTexture)return;u.tColor.value=rb.texture;u.tDepth.value=rb.depthTexture;u.uRes.value.set(rb.width,rb.height);u.uNear.value=c.near;u.uFar.value=c.far;
      const cs=G3.cs,fx=cs.cx==null?cs.x:cs.cx,fz=cs.cz==null?cs.z:cs.cz;u.uFocus.value=Math.max(3,Math.hypot(c.position.x-fx,c.position.y-1,c.position.z-fz));u.uMaxR.value=5.5*R.getPixelRatio();
      R.setRenderTarget(wb);q.render(R)},dispose(){q.dispose();m.dispose()}}}
