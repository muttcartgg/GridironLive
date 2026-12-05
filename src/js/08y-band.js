/* =========================================================
   08y · Halftime band (step 4B): after the halftime beauty shot, the host school's marching band takes the field
   in its colours (jackets, cross belts, shakos and plumes; brass and a drumline) behind a drum major. The formation
   morphs from a block at midfield to the school's initial, then to a field-wide star, while the camera rises from the
   band to a slow sweep from the press-box side. Music: the school's fight song from 07b when the user's pack has a
   public-domain melody (or the user's own recording); otherwise a procedural drum cadence (never a generic tune).
   A halftime report sits over the show (score, first-half numbers, leaders). About 18 s, skippable; the halftime
   studio show follows. Instanced: one draw each for bodies, legs, horns and drums (about 120 marchers).
   Settings › Broadcast › Halftime band.
   ========================================================= */
function bandOn(){return typeof cerOK==='function'&&cerOK('bandShow')}
/* formation points (field yards) */
function bandBlock(n){const cols=10,rows=Math.ceil(n/cols),out=[];for(let i=0;i<n;i++){const c=i%cols,r=(i/cols)|0;out.push([60+(r-(rows-1)/2)*2,CEN+(c-(cols-1)/2)*2])}return out}
function bandFPS(cand,n,seed){if(cand.length<=n)return cand.slice();const r=cerRng(seed),out=[cand[(r()*cand.length)|0]],d=cand.map(p=>Infinity);
  while(out.length<n){const l=out[out.length-1];let bi=0,bd=-1;for(let i=0;i<cand.length;i++){const q=cand[i],dd=(q[0]-l[0])**2+(q[1]-l[1])**2;if(dd<d[i])d[i]=dd;if(d[i]>bd){bd=d[i];bi=i}}out.push(cand[bi])}return out}
/* the school's initial, rasterised and spread evenly (reads from the press-box side: up the screen is the far sideline) */
function bandLetter(ch,n){const [cv,g]=cerCv(96,96);g.fillStyle='#000';g.fillRect(0,0,96,96);g.fillStyle='#fff';g.font=`400 92px "League Gothic",${FFONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(ch,48,52);
  const d=g.getImageData(0,0,96,96).data,cand=[];let x0=96,x1=0,y0=96,y1=0;for(let y=0;y<96;y+=2)for(let x=0;x<96;x+=2)if(d[(y*96+x)*4]>140){cand.push([x,y]);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  if(cand.length<n*.6)return bandBlock(n);const hgt=34,sc=hgt/Math.max(1,y1-y0),cx=(x0+x1)/2,cy=(y0+y1)/2;
  return bandFPS(cand,n,ch.charCodeAt(0)).map(([x,y])=>[60+(x-cx)*sc*1.12,CEN+(y-cy)*sc])}
function bandStar(n,rot){const V=[];for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5+(rot||0),R=k%2?9.5:23.5;V.push([60+Math.cos(a)*R*1.3,CEN+Math.sin(a)*R])}
  const L=[];let tot=0;for(let k=0;k<10;k++){const a=V[k],b=V[(k+1)%10],l=Math.hypot(b[0]-a[0],b[1]-a[1]);L.push(l);tot+=l}
  const out=[],step=tot/n;let k=0,acc=0;for(let i=0;i<n;i++){let s=i*step;k=0;acc=0;while(k<9&&acc+L[k]<s){acc+=L[k];k++}const u=(s-acc)/L[k],a=V[k],b=V[(k+1)%10];out.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])}return out}
/* who goes where: greedy nearest pairs, longest trips first */
function bandAssign(from,to){const n=from.length,used=new Uint8Array(n),out=new Array(n),ord=from.map((p,i)=>i).sort((a,b)=>Math.abs(from[b][0]-60)+Math.abs(from[b][1]-CEN)-(Math.abs(from[a][0]-60)+Math.abs(from[a][1]-CEN)));
  for(const i of ord){let bj=-1,bd=Infinity;for(let j=0;j<n;j++){if(used[j])continue;const d=(to[j][0]-from[i][0])**2+(to[j][1]-from[i][1])**2;if(d<bd){bd=d;bj=j}}used[bj]=1;out[i]=to[bj]}return out}
function bandGeo(c1,c2,pants,skin,plume){const P=[],C=c=>new THREE.Color(c),M=t3M,add=(g,m,c)=>P.push({g,m,c:C(c)});
  add(new THREE.BoxGeometry(.4,.2,.26),M(0,.88,0),pants);add(new THREE.BoxGeometry(.44,.62,.28),M(0,1.18,0),c1);
  for(const s of [-1,1]){add(new THREE.BoxGeometry(.06,.72,.02),M(s*.05,1.18,.145,0,0,s*.62),c2);add(new THREE.CylinderGeometry(.05,.045,.5,6),M(s*.25,1.2,.12,-.95,0,0),c1);add(new THREE.SphereGeometry(.05,6,5),M(s*.2,1.31,.36),skin)}
  add(new THREE.BoxGeometry(.5,.08,.3),M(0,1.5,0),c2);add(new THREE.CylinderGeometry(.05,.055,.1,8),M(0,1.55,0),skin);add(new THREE.SphereGeometry(.11,12,10),M(0,1.66,0),skin);
  add(new THREE.CylinderGeometry(.03,.135,.03,16),M(0,1.72,.03),'#0d0e10');add(new THREE.CylinderGeometry(.125,.13,.3,16),M(0,1.86,0),c1);add(new THREE.CylinderGeometry(.133,.133,.05,16),M(0,1.76,0),c2);
  add(new THREE.ConeGeometry(.055,.34,8),M(0,2.17,0),plume);return t3Merge(P)}
function bandLegGeo(pants){const P=[{g:new THREE.CylinderGeometry(.075,.065,.8,7),m:t3M(0,-.4,0),c:new THREE.Color(pants)},{g:new THREE.BoxGeometry(.12,.08,.24),m:t3M(0,-.82,.05),c:new THREE.Color('#0b0c0e')}];return t3Merge(P)}
function bandHornGeo(){const P=[{g:new THREE.CylinderGeometry(.028,.028,.46,8),m:t3M(0,0,.12,Math.PI/2,0,0),c:new THREE.Color('#ffffff')},{g:new THREE.CylinderGeometry(.11,.03,.2,14,1,true),m:t3M(0,0,.42,Math.PI/2,0,0),c:new THREE.Color('#ffffff')},{g:new THREE.BoxGeometry(.06,.1,.12),m:t3M(0,-.06,.06),c:new THREE.Color('#ffffff')}];return t3Merge(P)}
function bandDrumGeo(c1){const P=[{g:new THREE.CylinderGeometry(.2,.2,.17,18),m:t3M(0,0,0),c:new THREE.Color(c1)},{g:new THREE.CylinderGeometry(.205,.205,.02,18),m:t3M(0,.095,0),c:new THREE.Color('#f2f2ee')},{g:new THREE.CylinderGeometry(.205,.205,.02,18),m:t3M(0,-.095,0),c:new THREE.Color('#d8d8d4')}];return t3Merge(P)}
/* a procedural drum cadence through the music bus: snares, tenors, basses and the odd cymbal at 120 bpm */
function bandCadence(sec){if(typeof AC==='undefined'||!AC||muted||typeof noise!=='function')return null;let bus=null;try{bus=AC.createGain();bus.gain.value=.9;bus.connect(typeof MIX!=='undefined'&&MIX?MIX.mu:AC.destination);
  const st=60/120/4,SN='x.xxx.x.x.xxx.x.x.xxx.x.xxxxxxxx',TN='....x..x....x.......x..x..x.x...',BS='x.......x..x....x.......x.x.....',tt=[330,270,215,180],n=Math.floor(sec/st);let ti=0;
  A_OUT=bus;for(let i=0;i<n;i++){const t0=.08+i*st,j=i%32,acc=j%4===0?1:.62,bar=(i/32)|0;
    if(SN[j]==='x'){noise(.09,1900,.8,.12*acc,'bandpass',t0);if(typeof knock==='function')knock(t0,.05,3200,.9,.05*acc)}
    if(TN[j]==='x'&&bar%2){const f=tt[ti++%4];drop(f,f*.78,t0,.15,.08,'sine')}
    if(BS[j]==='x'){drop(78,42,t0,.3,.24,'sine')}
    if(j===0&&bar%4===0&&typeof cymbal==='function')cymbal(t0,1.2,.035)}}catch(e){console.warn('cadence',e)}finally{A_OUT=null}
  return {stop(){try{const t=AC.currentTime;bus.gain.cancelScheduledValues(t);bus.gain.setValueAtTime(bus.gain.value,t);bus.gain.linearRampToValueAtTime(0,t+.4);setTimeout(()=>{try{bus.disconnect()}catch(e){}},600)}catch(e){}}}}
/* the halftime report over the show */
function bandReport(){const [[A,ai],[H,hi]]=BC.sides(),st=S.stats,os=S.ostats||{},v=(i,a,b)=>i===0?a:b,ty=s=>(s.passYds||0)+(s.rushYds||0),to=s=>(s.int||0)+(s.fumLost||0),td=s=>s.thirdA?`${s.thirdC}/${s.thirdA}`:'0/0';
  const row=(lab,f)=>`<div class="hr"><b>${f(v(ai,st,os))}</b><em>${lab}</em><b>${f(v(hi,st,os))}</b></div>`;
  const lead=t=>{const l=BC.leaders(t)[0];return l?`<span><i style="background:${t.c1}"></i>${esc(t.abbr)} ${l[0]} <b>${esc(l[1])}</b> ${esc(l[2])}</span>`:''};
  return `<div class="cer-half"><div class="hh"><em>Halftime report</em><div class="sc"><span>${tvLogo(A,'xs')}${esc(A.abbr)}</span><b>${S.score[ai]}</b><i>–</i><b>${S.score[hi]}</b><span>${esc(H.abbr)}${tvLogo(H,'xs')}</span></div></div>
    ${row('Total yards',ty)}${row('Turnovers',to)}${row('3rd down',td)}<div class="hl">${lead(A)}${lead(H)}</div></div>`}
/* the lower third: the band's name from the fight-songs file (07b fsBand: "band", "bandNick") or generic text from the
   team data, "Halftime show" under it; the kicker names the school when the band's name does not, and the nickname */
function bandL3(t,song){const city=String(t.city||'').trim(),bd=typeof fsBand==='function'?fsBand(t):{name:city?city+' Marching Band':'The band',nick:'',real:false};
  const kick=[bd.real&&city&&!packNorm(bd.name).includes(packNorm(city))?city:'',bd.nick?'“'+bd.nick+'”':''].filter(Boolean).join(' · ');
  return `<div class="cer-l3 cer-band${bd.name.length>26?' long':''}" style="--c1:${t.c1};--c2:${cerOn(t.c1,t.c2)};--k:${inkOn(t.c1)}">${tvLogo(t,'sm')}<div>${kick?`<em>${esc(kick)}</em>`:''}<b>${esc(bd.name)}</b><small>Halftime show · ${song?'Playing “'+esc(song)+'”':'Drumline cadence'}</small></div></div>`}
function bandStart(cb){
  const t=S.neutral?S.home:hostT(),c2=cerOn(t.c1,t.c2),pants=lum(t.c1)>.12?shade(t.c1,-.55):'#1c1f24',plume=c2,n=120,ini=String(t.city||t.abbr||'A').trim().charAt(0).toUpperCase()||'A';
  const F0=bandBlock(n),F1=bandAssign(F0,bandLetter(ini,n)),star0=bandStar(n,0),F2=bandAssign(F1,star0),ROT=.32;
  /* the music: the host's own Halftime band sound (07b team sounds), else its fight song (own sound or public-domain melody), else the cadence */
  const own=typeof sxPick==='function'&&typeof fsOn==='function'&&fsOn()?sxPick(t,'half'):null;
  const melody=typeof fsFor==='function'&&(fsFor(t)&&fsFor(t).melody||typeof fsHasAudio==='function'&&fsHasAudio(t)),song=own?own.name:melody&&typeof fsSongName==='function'?fsSongName(t):'';
  const sh={kind:'band',dur:18.2,cb,P:[],noChains:true,
    html:bandL3(t,song)+bandReport(),
    build(sh){const G=sh.grp,sk=['#8A5A3A','#D6A47E','#5E3A22','#B98260'];
      const bm=cerMat(sh,{vertexColors:true,roughness:.62}),geoB=bandGeo(t.c1,c2,pants,sk[0],plume),geoB2=bandGeo(t.c1,c2,pants,sk[1],plume),geoL=bandLegGeo(pants);sh.own.push(geoB,geoB2,geoL);
      sh.body=[new THREE.InstancedMesh(geoB,bm,n),new THREE.InstancedMesh(geoB2,bm,n)];sh.legs=new THREE.InstancedMesh(geoL,bm,n*2);
      const brass=cerMat(sh,{vertexColors:true,color:'#E2B54C',metalness:.95,roughness:.28,envMap:typeof g3EnvTex==='function'?g3EnvTex(G3.env?G3.env.stage:'day'):null}),geoH=bandHornGeo(),geoD=bandDrumGeo(t.c1);sh.own.push(geoH,geoD);
      sh.drum=i=>i>=n-20;   /* the back two ranks of the block are the drumline */
      sh.horns=new THREE.InstancedMesh(geoH,brass,n-20);sh.drums=new THREE.InstancedMesh(geoD,cerMat(sh,{vertexColors:true,roughness:.4,metalness:.3}),20);
      for(const m of [...sh.body,sh.legs,sh.horns,sh.drums]){m.frustumCulled=false;m.castShadow=true;m.receiveShadow=false;G.add(m)}
      /* the drum major: white coat, a cape in the school colour, a tall plume and the mace */
      const dm=new THREE.Group(),wm=cerMat(sh,{color:'#F3F2EE',roughness:.55}),cm=cerMat(sh,{color:t.c1,roughness:.6,side:THREE.DoubleSide}),gm=cerMat(sh,{color:'#E2B54C',metalness:.9,roughness:.3});
      const mk=(geo,m,x,y,z,rx,rz)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx||0,0,rz||0);o.castShadow=true;dm.add(o);return o};
      mk(new THREE.BoxGeometry(.5,.7,.3),wm,0,1.3,0);mk(new THREE.BoxGeometry(.44,.2,.28),cm,0,.92,0);for(const s of [-1,1])mk(new THREE.CylinderGeometry(.075,.065,.88,7),cm,s*.11,.44,0);
      mk(new THREE.SphereGeometry(.12,12,10),cerMat(sh,{color:sk[1],roughness:.7}),0,1.82,0);mk(new THREE.CylinderGeometry(.14,.15,.5,16),cm,0,2.12,0);mk(new THREE.ConeGeometry(.07,.55,8),cerMat(sh,{color:c2,roughness:.7}),0,2.62,0);
      mk(new THREE.PlaneGeometry(.62,1.05),cm,0,1.1,-.17);const arm=new THREE.Group();arm.position.set(.3,1.58,0);dm.add(arm);
      const mace=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1.25,8),wm);mace.position.y=.55;arm.add(mace);const ball2=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),gm);ball2.position.y=1.2;arm.add(ball2);
      sh.dm=dm;sh.arm=arm;G.add(dm);
      if(own&&fsClip(t,own,{mode:'half',len:sh.dur}))sh.fs=true;else if(melody&&typeof fsPlay==='function'){try{fsPlay(t,'preview')}catch(e){}sh.fs=true}else sh.cad=bandCadence(sh.dur);
      if(typeof crowdShot==='function')try{crowdShot('clap',.35,{delay:.2,len:3,rel:1})}catch(e){}},
    stop(sh){if(sh.fs&&typeof fsStop==='function')try{fsStop(.6)}catch(e){}if(sh.cad)sh.cad.stop()},
    frame(sh,dt){const T=sh.t,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),SC=new THREE.Vector3(1,1,1),port=G3.h>G3.w*1.2;
      /* the timeline: block, march to the initial, hold, march to the star, hold (the star turns slowly) */
      const k1=cerSeg(T,3.2,7),k2=cerSeg(T,9.8,14.2),moving=(T>3.2&&T<7)||(T>9.8&&T<14.2),rot=T>14.2?cerSeg(T,14.2,18)*ROT:0,cr=Math.cos(rot),sr=Math.sin(rot);
      const beat=T*2.2*Math.PI,lift=moving?.5:.32;let hi=0,di=0;
      for(let i=0;i<n;i++){const a=F0[i],b=F1[i],c=F2[i];let x,y;if(T<9.8){x=cerLerp(a[0],b[0],k1);y=cerLerp(a[1],b[1],k1)}else{x=cerLerp(b[0],c[0],k2);y=cerLerp(b[1],c[1],k2)}
        if(rot){const dx=(x-60)/1.3,dy=y-CEN;x=60+(dx*cr-dy*sr)*1.3;y=CEN+dx*sr+dy*cr}
        const bob=Math.abs(Math.sin(beat))*.06;Q.setFromEuler(E.set(0,0,0));V.set(x,bob,y);M.compose(V,Q,SC);
        const sk=i%3===0?1:0;sh.body[sk].setMatrixAt(i,M);V.set(0,-60,0);M.compose(V,Q,SC);sh.body[1-sk].setMatrixAt(i,M);
        for(const s of [-1,1]){const sw=Math.sin(beat+(s>0?Math.PI:0))*lift;Q.setFromEuler(E.set(Math.max(-.25,sw),0,0));V.set(x+s*.1,.84+bob,y);M.compose(V,Q,SC);sh.legs.setMatrixAt(i*2+(s>0?1:0),M)}
        Q.setFromEuler(E.set(0,0,0));if(sh.drum(i)){V.set(x,.92+bob,y+.3);M.compose(V,Q,SC);sh.drums.setMatrixAt(di++,M)}else{V.set(x,1.5+bob,y+.06);M.compose(V,Q,SC);sh.horns.setMatrixAt(hi++,M)}}
      for(const m of [...sh.body,sh.legs,sh.horns,sh.drums])m.instanceMatrix.needsUpdate=true;
      /* the drum major leads from the front (the press-box side), facing the band, the mace keeping time */
      const dmz=T<7?cerLerp(CEN+13.5,CEN+26,cerSeg(T,3.2,7)):CEN+26;sh.dm.position.set(60,Math.abs(Math.sin(beat))*.05,Math.min(FW+1.5,dmz));sh.dm.rotation.y=Math.PI;sh.arm.rotation.z=-.4+Math.sin(beat)*.55;sh.arm.rotation.x=Math.sin(beat*.5)*.3;
      /* the report shrinks to the score once the field-wide formation needs the screen */
      if(!sh.hv)sh.hv=document.querySelector('#cerOv .cer-half');if(sh.hv)sh.hv.classList.toggle('mini',T>9.4);
      /* cameras: low on the block and the drum major, then high from the press-box side, sweeping slowly */
      if(T<3.2){const k=cerSeg(T,0,3.2);cerCam(cerLerp(46,64,k),cerLerp(5.5,8,k),CEN+cerLerp(27,30,k),60,1.3,CEN+2,58);sh.cut=0}
      else{if(!sh.cut){sh.cut=1;S.cutA=Math.max(S.cutA||0,.55)}const az=cerLerp(-.46,.46,cerSeg(T,3.2,sh.dur)),R=port?104:76,hh=port?62:46;cerCam(60+Math.sin(az)*R,hh,CEN+Math.cos(az)*R,60,0,CEN+3,64)}}};
  return cerStart(sh)}
if(typeof SETTINGS_EXTRA!=='undefined')SETTINGS_EXTRA.push({card:'Broadcast',key:'bandShow',label:'Halftime band',opts:[[1,'On'],[0,'Off']],def:1,bool:true,note:'3D: the host school’s marching band on the field at halftime (block, the school’s initial, a field-wide star) with a halftime report. Tap to skip.'});
