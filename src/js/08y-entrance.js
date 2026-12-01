/* =========================================================
   08y · Team entrance (step 4B): after the opening flyover, the home team (the user's at a neutral site) runs out
   of an inflatable tunnel in its colours at the left end zone, through smoke, past the spirit squad and through a
   run-through banner (team colours and words only: no logo or mark), behind flag runners, to a crowd roar.
   Traditions come from data when a pack gives the team an "entrance" string (words: smoke, flag, banner, tunnel,
   endzone, e.g. "smoke flag"); otherwise each school gets a fixed mix of them. About 9 s, skippable (tap / Skip).
   Settings › Broadcast › Team entrances. Runs on the 08y-ceremony runner (camera, overlay, actors swap, cleanup).
   ========================================================= */
function entOn(){return typeof cerOK==='function'&&cerOK('entrance')}
function entStyle(t){const f=String(t.entrance||(t.std&&t.std.ent)||'').toLowerCase();
  if(f)return {smoke:/smoke/.test(f),flags:/flag/.test(f),tunnel:!/end ?zone/.test(f)||/tunnel/.test(f),banner:!/no ?banner/.test(f)};
  const h=typeof cerHash==='function'?cerHash('ent'+t.id+(t.abbr||'')):t.id*2654435761>>>0;return {smoke:h%3!==2,flags:h%3!==1,tunnel:true,banner:true}}
/* a simple low-poly spirit-squad figure (vertex colours, one draw for the whole squad): top, skirt, skin, raised arms */
function entFigGeo(top,skirt,skin,hair){const P=[],C=c=>new THREE.Color(c),M=t3M,add=(g,m,c)=>P.push({g,m,c:C(c)});
  for(const s of [-1,1]){add(new THREE.CylinderGeometry(.055,.065,.86,8),M(s*.085,.43,0),skin);add(new THREE.BoxGeometry(.11,.07,.2),M(s*.085,.035,.03),'#F4F4F2');
    add(new THREE.CylinderGeometry(.04,.045,.56,6),M(s*.2,1.73,0,0,0,s*-.42),skin)}
  add(new THREE.CylinderGeometry(.13,.27,.3,12),M(0,.93,0),skirt);add(new THREE.CylinderGeometry(.16,.13,.5,12),M(0,1.3,0),top);
  add(new THREE.CylinderGeometry(.045,.05,.1,8),M(0,1.58,0),skin);add(new THREE.SphereGeometry(.115,12,10),M(0,1.72,0),skin);add(new THREE.SphereGeometry(.12,12,10),M(0,1.75,-.025),hair);
  return t3Merge(P)}
/* a flag on a pole: a waving plane (vertices moved each frame), pinned at the pole */
function entFlag(sh,t,w,h){const [cv,g]=cerCv(512,320),c2=cerOn(t.c1,t.c2);g.fillStyle=t.c1;g.fillRect(0,0,512,320);g.fillStyle=c2;g.fillRect(0,0,512,22);g.fillRect(0,298,512,22);
  cerText(g,String(t.abbr||t.name||'').toUpperCase(),256,164,220,440,c2,shade(t.c1,-.45),10);
  const geo=new THREE.PlaneGeometry(w,h,14,6);geo.translate(-w/2,0,0);const tb=cerTex(sh,cv);tb.wrapS=THREE.RepeatWrapping;tb.repeat.x=-1;tb.offset.x=1;
  const me=new THREE.Group(),fr=new THREE.Mesh(geo,cerMat(sh,{map:cerTex(sh,cv),side:THREE.FrontSide,roughness:.8,emissive:'#ffffff',emissiveMap:null,emissiveIntensity:0})),bk=new THREE.Mesh(geo,cerMat(sh,{map:tb,side:THREE.BackSide,roughness:.8}));fr.castShadow=true;me.add(fr,bk);
  const base=geo.attributes.position.array.slice();return {me,tick(t0,sp){const a=geo.attributes.position.array;for(let i=0;i<a.length;i+=3){const x=base[i],k=-x/w;a[i+2]=Math.sin(x*1.6+t0*(6+sp*.4))*.32*k+Math.sin(base[i+1]*1.1+t0*3)*.06*k;a[i+1]=base[i+1]-k*k*.25*(1-Math.min(1,sp/6))}
    geo.attributes.position.needsUpdate=true;geo.computeVertexNormals()}}}
/* billboard smoke: instanced quads with per-puff size, alpha and colour */
function entSmoke(sh,n){const pg=new THREE.PlaneGeometry(1,1),geo=new THREE.InstancedBufferGeometry();geo.index=pg.index;geo.setAttribute('position',pg.attributes.position);geo.setAttribute('uv',pg.attributes.uv);
  const aP=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3),aS=new THREE.InstancedBufferAttribute(new Float32Array(n),1),aA=new THREE.InstancedBufferAttribute(new Float32Array(n),1),aC=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);
  for(const a of [aP,aS,aA,aC])a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('aP',aP);geo.setAttribute('aS',aS);geo.setAttribute('aA',aA);geo.setAttribute('aC',aC);geo.instanceCount=n;sh.own.push(pg);
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uK:{value:1}},
    vertexShader:'attribute vec3 aP;attribute float aS;attribute float aA;attribute vec3 aC;varying vec2 vU;varying float vA;varying vec3 vC;void main(){vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec3 w=aP+(r*position.x+u*position.y)*aS;vU=uv;vA=aA;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:'uniform float uK;varying vec2 vU;varying float vA;varying vec3 vC;void main(){vec2 d=vU-.5;float r=length(d)*2.;float a=1.-smoothstep(.15,1.,r);float s=.82+.18*sin(vU.x*13.+vU.y*9.);a*=s*vA;if(a<.004)discard;gl_FragColor=vec4(vC*uK,a);}'});
  const me=new THREE.Mesh(geo,m);me.frustumCulled=false;me.renderOrder=5;sh.grp.add(me);
  const st=new Float32Array(n*8);for(let i=0;i<n;i++)st[i*8+7]=-1;   /* x y z vx vy vz age life */
  let next=0,acc=0;const r=cerRng(97),C=new THREE.Color();
  return {me,emit(x,y,z,col,sp){const i=next;next=(next+1)%n;const k=i*8;st[k]=x;st[k+1]=y;st[k+2]=z;st[k+3]=(sp||1.6)*(.6+r()*.8);st[k+4]=.35+r()*.5;st[k+5]=(r()-.5)*1.4;st[k+6]=0;st[k+7]=2.6+r()*1.4;C.set(col);aC.setXYZ(i,C.r,C.g,C.b)},
    tick(dt,rate,x,y,z,cols){acc+=dt*rate;while(acc>=1){acc-=1;this.emit(x,y+r()*.8,z+(r()-.5)*2.4,cols[(r()*cols.length)|0])}
      for(let i=0;i<n;i++){const k=i*8;if(st[k+7]<0){aA.setX(i,0);continue}st[k+6]+=dt;const u=st[k+6]/st[k+7];if(u>=1){st[k+7]=-1;aA.setX(i,0);continue}
        st[k]+=st[k+3]*dt;st[k+1]+=st[k+4]*dt;st[k+2]+=st[k+5]*dt;st[k+3]*=1-dt*.5;aP.setXYZ(i,st[k],st[k+1],st[k+2]);aS.setX(i,1.3+u*5.2);aA.setX(i,.62*Math.min(1,u*7)*(1-u)*(1-u))}
      aP.needsUpdate=aS.needsUpdate=aA.needsUpdate=aC.needsUpdate=true;
      const L=G3T&&G3T.T?1-.55*(G3T.T.D||0):1;m.uniforms.uK.value=L}}}
function entStart(cb){
  const t=S.neutral||!S.userHome?(S.neutral?S.home:hostT()):S.home,sty=entStyle(t),c2=cerOn(t.c1,t.c2),bx=7,cz=CEN;
  /* the travelling party: starters first, a few more behind them */
  const seen=new Set(),pl=[];for(const pos of ['QB','RB','WR','TE','OL','DL','LB','CB','S','K'])for(const p of (typeof depth==='function'?depth(t,pos):[]).slice(0,{QB:2,RB:2,WR:4,TE:2,OL:5,DL:4,LB:3,CB:3,S:2,K:1}[pos]))if(!seen.has(p)){seen.add(p);pl.push(p)}
  const r=cerRng(t.id*13+7);for(let i=pl.length-1;i>0;i--){const j=(r()*(i+1))|0;[pl[i],pl[j]]=[pl[j],pl[i]]}
  const q=pl.indexOf((depth(t,'QB')||[])[0]);if(q>0){const x=pl[q];pl.splice(q,1);pl.unshift(x)}   /* the quarterback leads them out */
  const x0=sty.tunnel?-8.6:-5,runners=pl.map((p,i)=>{const role=p.pos==='OL'||p.pos==='DL'?p.pos:p.pos==='QB'?'QB':p.pos==='K'?'K':'WR';
    return {side:'o',role,key:'E'+i,team:t,user:t===S.home,x:x0-i*.32,y:cz+(r()-.5)*1.8,vx:0,vy:0,z:0,pl:p,num:p.num,face:1,phase:r()*6.28,fallen:false,fallP:0,stun:0,
      _t:1.25+i*.1+r()*.05,_v:7.6+r()*1.4,_sp:(r()-.5)*1.25,_end:24+r()*14,_y0:cz+(r()-.5)*1.6}});
  const name=String(t.name||t.city||'').trim();
  const sh={kind:'entrance',dur:9.4,cb,P:runners,noChains:false,
    html:`<div class="cer-l3" style="--c1:${t.c1};--c2:${c2};--k:${inkOn(t.c1)}">${tvLogo(t,'sm')}<div><em>Team entrance</em><b>Here come the ${esc(name)}</b><small>${esc(t.city)}${t.rec?' · '+esc(recStr(t)):''}</small></div></div>`,
    build(sh){const G=sh.grp,sk=['#B07A52','#E0B08A','#7A4A2C','#C8946A'];
      /* the tunnel: an inflatable half-cylinder in the school's colours with its name down the side */
      if(sty.tunnel){const [cv,g]=cerCv(1024,256);g.fillStyle=t.c1;g.fillRect(0,0,1024,256);g.fillStyle=c2;for(const y of [18,226])g.fillRect(0,y,1024,12);
        cerText(g,name.toUpperCase(),256,128,150,440,c2,shade(t.c1,-.5),8);cerText(g,name.toUpperCase(),768,128,150,440,c2,shade(t.c1,-.5),8);
        const tx=cerTex(sh,cv),tg=new THREE.CylinderGeometry(2.7,2.7,8,28,1,true,0,Math.PI);tg.rotateZ(Math.PI/2);tg.rotateX(-Math.PI/2);
        const tm=cerMat(sh,{map:tx,side:THREE.DoubleSide,roughness:.55});const tun=new THREE.Mesh(tg,tm);tun.position.set(-5.5,0,cz);tun.castShadow=true;tun.receiveShadow=true;G.add(tun);
        const arch=new THREE.Mesh(new THREE.TorusGeometry(2.72,.32,10,28,Math.PI),cerMat(sh,{color:c2,roughness:.5}));arch.rotation.y=Math.PI/2;arch.position.set(-1.5,0,cz);arch.castShadow=true;G.add(arch);
        const in2=new THREE.Mesh(new THREE.PlaneGeometry(5.4,2.7),cerMat(sh,{color:'#050608',roughness:1}));in2.rotation.y=Math.PI/2;in2.position.set(-9.4,1.35,cz);G.add(in2)}
      /* the run-through banner: two halves on poles, torn apart by the first man through */
      if(sty.banner){const [cv,g]=cerCv(1024,320);g.fillStyle=t.c1;g.fillRect(0,0,1024,320);g.fillStyle=c2;g.fillRect(0,0,1024,16);g.fillRect(0,304,1024,16);
        for(let i=0;i<9;i++){g.fillStyle=i%2?shade(t.c1,.12):shade(t.c1,-.1);g.globalAlpha=.25;g.fillRect(i*114,16,57,288);g.globalAlpha=1}
        cerText(g,'HERE COME THE',512,70,64,700,c2);cerText(g,name.toUpperCase(),512,190,190,960,c2,shade(t.c1,-.55),12);
        const tx=cerTex(sh,cv),W=6,Hh=3.4,y0=.55;sh.halves=[];
        for(const s of [0,1]){const geo=new THREE.PlaneGeometry(W,Hh,8,4);geo.translate(s?-W/2:W/2,Hh/2+y0,0);const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+(s?.5:0));
          const m=cerMat(sh,{map:tx,side:THREE.DoubleSide,roughness:.75,emissive:'#ffffff',emissiveMap:tx,emissiveIntensity:.42}),me=new THREE.Mesh(geo,m);me.castShadow=true;const pv=new THREE.Group();pv.position.set(bx,0,s?cz-W:cz+W);pv.rotation.y=Math.PI/2;pv.add(me);G.add(pv);sh.halves.push(pv)}
        const pm=cerMat(sh,{color:'#C9CDD3',metalness:.6,roughness:.35});for(const s of [-1,1]){const po=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,4.4,8),pm);po.position.set(bx+.08,2.2,cz+s*W);G.add(po)}}
      /* the spirit squad: a corridor either side of the runway, two more on the banner poles */
      const sq=[];for(let i=0;i<6;i++)for(const s of [-1,1]){const x=-.6+i*2.35;if(Math.abs(x-bx)<1.4)continue;sq.push([x,cz+s*(4.4+(i%2)*.5),s])}
      if(sty.banner)for(const s of [-1,1])sq.push([bx+.6,cz+s*6.7,s]);
      const nS=sq.length,geoA=entFigGeo(c2==='#FFFFFF'||c2==='#0B0E14'?'#F4F4F2':c2,t.c1,sk[0],'#3a2618'),geoB=entFigGeo(t.c1,c2,sk[2],'#120c08');
      const bm=cerMat(sh,{vertexColors:true,roughness:.7});sh.sqA=new THREE.InstancedMesh(geoA,bm,nS);sh.sqB=new THREE.InstancedMesh(geoB,bm,nS);for(const m of [sh.sqA,sh.sqB]){m.castShadow=true;m.frustumCulled=false;G.add(m)}
      sh.poms=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.14,1),cerMat(sh,{color:'#ffffff',roughness:.9}),nS*2);sh.poms.frustumCulled=false;G.add(sh.poms);sh.sq=sq;
      {const C=new THREE.Color();for(let i=0;i<nS*2;i++){C.set((i>>1)%2?'#F4F4F2':t.c1);sh.poms.setColorAt(i,C)}sh.poms.instanceColor.needsUpdate=true}
      /* flag runners lead the team out (around the banner) */
      sh.fl=[];if(sty.flags)for(let i=0;i<4;i++){const f=entFlag(sh,t,3,1.9),pole=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,4.3,6),cerMat(sh,{color:'#D9DCE0',metalness:.6,roughness:.3}));
        const g2=new THREE.Group();pole.position.y=2.25;f.me.position.set(0,3.35,0);g2.add(pole,f.me);G.add(g2);sh.fl.push({g:g2,f,t0:.35+i*.3,s:i%2?1:-1,xs:11.2+(i>>1)*3.4,zs:8.2+(i>>1)*.6})}
      sh.flB=sh.fl.length?new THREE.InstancedMesh(geoB,bm,sh.fl.length):null;if(sh.flB){sh.flB.frustumCulled=false;sh.flB.castShadow=true;G.add(sh.flB)}
      sh.own.push(geoA,geoB);
      if(sty.smoke)sh.smoke=entSmoke(sh,150);
      sh.cols=['#EDEEF0','#D9DBDF','#F6F6F6',lum(t.c1)>.08?shade(t.c1,.25):'#C9CCD2'];
      if(typeof drumline==='function')try{drumline(true)}catch(e){}},
    frame(sh,dt){const T=sh.t,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),SC=new THREE.Vector3(1,1,1);
      /* runners */
      let lead=-9;for(const p of sh.P){const ox=p.x,oy=p.y;if(T>=p._t){const run=(T-p._t)*p._v,x=Math.min(p._end,x0+run);p.x=x;const past=Math.max(0,x-bx);p.y=p._y0+past*p._sp*.55;
          if(x>=p._end){const k=T-p._t-(p._end-x0)/p._v;p.z=k>.3?Math.max(0,Math.sin(k*7+p.phase))*.32:0}}
        p.vx=dt>0?(p.x-ox)/dt:0;p.vy=dt>0?(p.y-oy)/dt:0;if(p.x>lead)lead=p.x}
      /* the banner: torn when the first man reaches it */
      if(sh.halves){if(!sh.tear&&lead>=bx-.55){sh.tear=T;if(typeof sfx==='function')try{sfx('roar')}catch(e){}if(typeof crowdShot==='function')try{crowdShot('yay',.8,{attack:.08,len:4.5,rel:1.2})}catch(e){}
          if(typeof haptic==='function')haptic('medium');sh.bits=cerConfetti(sh,[t.c1,c2,t.c1],160,bx,cz,3,10,4.2)}
        const k=sh.tear?cerEase((T-sh.tear)/.55):0;sh.halves.forEach((h,i)=>{const s=i?1:-1;h.rotation.y=Math.PI/2+s*k*1.75;h.rotation.z=-s*k*.25;h.position.y=-k*.4})}
      if(sh.bits)sh.bits.tick(dt,T,false);
      /* squad: bouncing, pom-poms going */
      const n=sh.sq.length,hype=sh.tear?1:.45;for(let i=0;i<n;i++){const [x,z,s]=sh.sq[i],b=Math.max(0,Math.sin(T*(5.5+i%3)+i*1.3))*.22*hype,yaw=Math.atan2(-s,0)*0;
        Q.setFromEuler(E.set(0,s>0?Math.PI:0,0));V.set(x,b,z);M.compose(V,Q,SC);const show=M.clone();if(i%2){sh.sqA.setMatrixAt(i,show);V.set(0,-50,0);M.compose(V,Q,SC);sh.sqB.setMatrixAt(i,M)}else{sh.sqB.setMatrixAt(i,show);V.set(0,-50,0);M.compose(V,Q,SC);sh.sqA.setMatrixAt(i,M)}
        for(const a of [-1,1]){const w=Math.sin(T*9+i+a)*.12*hype;V.set(x+a*.34*(s>0?-1:1),b+2.0+w,z+(s>0?-.05:.05));M.compose(V,Q,SC);sh.poms.setMatrixAt(i*2+(a>0?1:0),M)}}
      sh.sqA.instanceMatrix.needsUpdate=sh.sqB.instanceMatrix.needsUpdate=sh.poms.instanceMatrix.needsUpdate=true;
      /* flag runners: out of the tunnel, wide round the banner, on down the field */
      sh.fl.forEach((f,i)=>{if(T<f.t0){f.g.visible=false;sh.flB.setMatrixAt(i,M.makeTranslation(0,-50,0));return}f.g.visible=true;const d=(T-f.t0)*6.4,x=Math.min(f.xs,-3+d),u=clamp((x+2.5)/(bx+1.5),0,1),z=cz+f.s*(1.2+(f.zs-1.2)*Math.sin(u*Math.PI/2));
        const sp=x<f.xs?6.4:0,bob=sp?Math.abs(Math.sin(T*9+i))*.12:Math.max(0,Math.sin(T*6+i))*.06;f.g.position.set(x+.25,bob,z+f.s*-.3);f.f.tick(T,sp||2.5);Q.setFromEuler(E.set(0,Math.PI/2,0));V.set(x,bob,z);M.compose(V,Q,SC);sh.flB.setMatrixAt(i,M)});
      if(sh.flB)sh.flB.instanceMatrix.needsUpdate=true;
      if(sh.smoke)sh.smoke.tick(dt,T<5.2?(T>2.3&&T<3.6?42:22):0,sty.tunnel?-1.3:-2.5,.4,cz,sh.cols);
      /* cameras: on the banner from the field side, a tracking shot beside the team, a high crane to finish */
      let cut=0;if(T<3.7){const k=cerSeg(T,0,3.7);cerCam(cerLerp(22.5,19.5,k),cerLerp(1.45,1.7,k),cz-cerLerp(4.2,3.3,k),2,2.3,cz+.4,58)}
      else if(T<6.5){cut=1;const k=cerSeg(T,3.7,6.5),fx=clamp(lead-4,6,30);cerCam(cerLerp(4,22,k),3.1,cz+15.5,fx,1.1,cz,64)}
      else{cut=2;const k=cerSeg(T,6.5,sh.dur);cerCam(cerLerp(46,56,k),cerLerp(13,23,k),cz+cerLerp(30,42,k),cerLerp(20,24,k),0,cz,60)}
      if(cut!==sh.cut){if(sh.cut!=null)S.cutA=Math.max(S.cutA||0,.55);sh.cut=cut}}};
  return cerStart(sh)}
/* after the opening flyover (08t g3Establish 'open'), or straight from the pregame show when the flyover is off */
if(typeof g3Establish==='function'){const _ge=g3Establish;g3Establish=function(kind,cb){
  if(kind==='open'&&cb&&entOn()&&S.home&&!LG.live){const go=cb;let ran=false;cb=()=>{if(ran)return;ran=true;if(!entStart(go))go()}}
  else if(kind==='half'&&cb&&typeof bandOn==='function'&&bandOn()&&S.home){const go=cb;let ran=false;cb=()=>{if(ran)return;ran=true;if(!bandStart(go))go()}}
  return _ge.call(this,kind,cb)}}
if(typeof SETTINGS_EXTRA!=='undefined')SETTINGS_EXTRA.push({card:'Broadcast',key:'entrance',label:'Team entrances',opts:[[1,'On'],[0,'Off']],def:1,bool:true,note:'3D: after the stadium flyover, the home team runs out through smoke, flags and a run-through banner. Tap to skip.'});
