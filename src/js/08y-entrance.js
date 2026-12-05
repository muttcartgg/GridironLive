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
/* the spirit squad: 08u's figure with the officials' body (no pads, no helmet) at its lowest detail, in a cheer uniform
   painted into its own atlas (a top in the school colour with trim, a skirt over bare legs, white sneakers, hair for
   the cap); posed through the officials' signals (arms up, waving) with hops, pom-poms in the hands. The figures are
   the show's own (not in P) and are solved here each frame. */
function entCheerMat(sh,t,tone){const k='cm'+tone;if(sh[k])return sh[k];const [cv,g]=a3Cv(512,512,1),RG=A3_RG,c1=t.c1,c2=cerOn(t.c1,t.c2),skin=TONES[tone&3]||'#A8693A',hair=['#140d08','#24160c','#3a2414','#5a3a1e'][tone&3];
  a3Fill(g,c1,RG.JER);g.fillStyle=c2;g.fillRect(0,0,256,14);g.fillRect(0,96,256,10);g.fillRect(0,178,256,14);
  a3Fill(g,c1,RG.SLV);g.fillStyle=c2;g.fillRect(256,50,128,14);a3Fill(g,c1,RG.SHO);
  /* the skirt over the hips and thighs, bare legs below it */
  a3Fill(g,skin,RG.PAN);g.fillStyle=c1;g.fillRect(0,192,256,40);g.fillStyle=c2;g.fillRect(0,228,256,7);
  a3Fill(g,'#F2F2EF',RG.SOK);a3Fill(g,'#FBFBF9',RG.CLT);a3Fill(g,hair,RG.CAP);a3Fill(g,hair,[384,256,128,64]);
  a3Skin(g);return sh[k]=cerMat(sh,{map:cerTex(sh,cv),roughness:.78})}
function entCheer(sh,t,x,z,i,extra){const tone=[1,2,0,3,2,1,0,3][i%8],p={ref:'C',tone,x,y:z,vx:0,vy:0,z:0,face:1,phase:i*.7,pl:{ht:65+(i%4)*1.4,wt:126,tone},num:0,role:'',side:'o',sig:'',sigT0:0,sigEnd:0};
  if(typeof athBody==='function')athBody(p);const f=a3Fig(p,null,{grp:sh.grp});f.body.material=entCheerMat(sh,t,tone);f.body.userData.shared=1;f.body.visible=true;
  return Object.assign({p,f,i,look:[x,CEN]},extra||{})}
/* solve the squad: a look target stands in for the ball (officials face the ball), no carrier */
const ENT_V=new Float64Array(6);
function entSolve(sh,list,dt){const now=G3.t*1000,b0=ball,c0=ATH.car,d0=ATH.dt;ATH.dt=dt;ATH.car=null;
  try{for(const c of list){const p=c.p;ball={x:c.look[0],y:c.look[1],z:0,state:'dead',T:0};a3Eval(p,c.f.a,now,dt);a3Solve(c.f,now,dt);
    if(c.hands){a3BW(c.f,A3_FAL,0,-.17,.02,ENT_V,0);a3BW(c.f,A3_FAR,0,-.17,.02,ENT_V,3);c.hands(ENT_V)}}}
  finally{ball=b0;ATH.car=c0;ATH.dt=d0}}
function entSig(p,sig,now){if(p.sig!==sig){p.sig=sig;p.sigT0=now}p.sigEnd=sig?now+600:0}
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
  return {me,emit(x,y,z,col,sp){const i=next;next=(next+1)%n;const k=i*8;st[k]=x;st[k+1]=y;st[k+2]=z;st[k+3]=(sp||1.6)*(.6+r()*.8);st[k+4]=1.05+r()*1.1;st[k+5]=(r()-.5)*1.8;st[k+6]=0;st[k+7]=3+r()*1.8;C.set(col);aC.setXYZ(i,C.r,C.g,C.b)},
    tick(dt,rate,x,y,z,cols){acc+=dt*rate;while(acc>=1){acc-=1;this.emit(x,y+r()*.8,z+(r()-.5)*2.4,cols[(r()*cols.length)|0])}
      for(let i=0;i<n;i++){const k=i*8;if(st[k+7]<0){aA.setX(i,0);continue}st[k+6]+=dt;const u=st[k+6]/st[k+7];if(u>=1){st[k+7]=-1;aA.setX(i,0);continue}
        st[k]+=st[k+3]*dt;st[k+1]+=st[k+4]*dt;st[k+2]+=st[k+5]*dt;st[k+3]*=1-dt*.5;aP.setXYZ(i,st[k],st[k+1],st[k+2]);aS.setX(i,1.8+u*6.4);aA.setX(i,.7*Math.min(1,u*6)*(1-u)*(1-u))}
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
  /* the drumline plays them out: named when the fight-songs file gives the band (07b fsBand); the school is named already */
  const bd=typeof fsBand==='function'?fsBand(t):null;
  const sh={kind:'entrance',dur:9.4,cb,P:runners,noChains:false,
    html:`<div class="cer-l3" style="--c1:${t.c1};--c2:${c2};--k:${inkOn(t.c1)}">${tvLogo(t,'sm')}<div><em>Team entrance</em><b>Here come the ${esc(name)}</b><small>${esc(t.city)}${t.rec?' · '+esc(recStr(t)):''}${bd&&bd.real?` · <span class="cer-bd">♪ ${esc(bd.name)}</span>`:''}</small></div></div>`,
    build(sh){const G=sh.grp,sk=['#B07A52','#E0B08A','#7A4A2C','#C8946A'];
      /* the tunnel: an inflatable half-cylinder in the school's colours with its name down the side */
      if(sty.tunnel){const [cv,g]=cerCv(1024,256);g.fillStyle=t.c1;g.fillRect(0,0,1024,256);g.fillStyle=c2;for(const y of [18,226])g.fillRect(0,y,1024,12);
        cerText(g,name.toUpperCase(),256,128,150,440,c2,shade(t.c1,-.5),8);cerText(g,name.toUpperCase(),768,128,150,440,c2,shade(t.c1,-.5),8);
        const tx=cerTex(sh,cv),tg=new THREE.CylinderGeometry(2.7,2.7,8,28,1,true,0,Math.PI);tg.rotateZ(Math.PI/2);tg.rotateX(-Math.PI/2);
        const tm=cerMat(sh,{map:tx,side:THREE.FrontSide,roughness:.55});const tun=new THREE.Mesh(tg,tm);tun.position.set(-5.5,0,cz);tun.castShadow=true;tun.receiveShadow=true;G.add(tun);
        const tin=new THREE.Mesh(tg,cerMat(sh,{color:shade(t.c1,-.6),side:THREE.BackSide,roughness:.9}));tin.position.copy(tun.position);G.add(tin);
        const arch=new THREE.Mesh(new THREE.TorusGeometry(2.72,.32,10,28,Math.PI),cerMat(sh,{color:c2,roughness:.5}));arch.rotation.y=Math.PI/2;arch.position.set(-1.5,0,cz);arch.castShadow=true;G.add(arch);
        const in2=new THREE.Mesh(new THREE.PlaneGeometry(5.4,2.7),cerMat(sh,{color:'#050608',roughness:1}));in2.rotation.y=Math.PI/2;in2.position.set(-9.4,1.35,cz);G.add(in2)}
      /* the run-through banner: two halves on poles, torn apart by the first man through */
      if(sty.banner){const [cv,g]=cerCv(1024,320);g.fillStyle=t.c1;g.fillRect(0,0,1024,320);g.fillStyle=c2;g.fillRect(0,0,1024,16);g.fillRect(0,304,1024,16);
        for(let i=0;i<9;i++){g.fillStyle=i%2?shade(t.c1,.12):shade(t.c1,-.1);g.globalAlpha=.25;g.fillRect(i*114,16,57,288);g.globalAlpha=1}
        cerText(g,'HERE COME THE',512,70,64,700,c2);cerText(g,name.toUpperCase(),512,190,190,960,c2,shade(t.c1,-.55),12);
        const tx=cerTex(sh,cv),W=6,Hh=3.4,y0=.55;sh.halves=[];
        for(const s of [0,1]){const geo=new THREE.PlaneGeometry(W,Hh,8,4);geo.translate(s?-W/2:W/2,Hh/2+y0,0);const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+(s?.5:0));
          const m=cerMat(sh,{map:tx,side:THREE.FrontSide,roughness:.75,emissive:'#ffffff',emissiveMap:tx,emissiveIntensity:.42}),me=new THREE.Mesh(geo,m);me.castShadow=true;
          const bk=new THREE.Mesh(geo,cerMat(sh,{color:shade(t.c1,.18),side:THREE.BackSide,roughness:.85,emissive:t.c1,emissiveIntensity:.18}));const pv=new THREE.Group();pv.position.set(bx,0,s?cz-W:cz+W);pv.rotation.y=Math.PI/2;pv.add(me,bk);G.add(pv);sh.halves.push(pv)}
        const pm=cerMat(sh,{color:'#C9CDD3',metalness:.6,roughness:.35});for(const s of [-1,1]){const po=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,4.4,8),pm);po.position.set(bx+.08,2.2,cz+s*W);G.add(po)}}
      /* the spirit squad: a corridor either side of the runway, two more on the banner poles; pom-poms in the hands */
      const sq=[];for(let i=0;i<6;i++)for(const sd of [-1,1]){const x=-.6+i*2.35;if(Math.abs(x-bx)<1.4)continue;sq.push([x,cz+sd*(4.5+(i%2)*.45)])}
      if(sty.banner)for(const sd of [-1,1])sq.push([bx+.7,cz+sd*6.75]);
      sh.sq=sq.map(([x,z],i)=>entCheer(sh,t,x,z,i,{look:[x,cz],hold:i>=sq.length-(sty.banner?2:0)}));
      const pm=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.11,1),cerMat(sh,{color:'#ffffff',roughness:.95}),sh.sq.length*2);pm.frustumCulled=false;pm.castShadow=true;G.add(pm);sh.poms=pm;
      {const C=new THREE.Color();for(let i=0;i<pm.count;i++){C.set((i>>1)%2?'#F4F4F2':t.c1);pm.setColorAt(i,C)}pm.instanceColor.needsUpdate=true}
      const PM=new THREE.Matrix4(),PS=new THREE.Vector3(1,1,1),PQ=new THREE.Quaternion(),PV=new THREE.Vector3();
      sh.sq.forEach((c,i)=>{c.hands=v=>{for(const k of [0,1]){PV.set(v[k*3],v[k*3+1],v[k*3+2]);PS.setScalar(1+.12*Math.sin(G3.t*14+i+k));PM.compose(PV,PQ,PS);pm.setMatrixAt(i*2+k,PM)}}});
      /* flag runners lead the team out: round the banner poles to an honour guard either side of the runway, flags held high */
      sh.fl=[];if(sty.flags)for(let i=0;i<4;i++){const f=entFlag(sh,t,3,1.9),pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,3.4,6),cerMat(sh,{color:'#D9DCE0',metalness:.6,roughness:.3}));
        const g2=new THREE.Group();pole.position.y=1.2;f.me.position.set(0,2.05,0);g2.add(pole,f.me);g2.visible=false;G.add(g2);
        const c=entCheer(sh,t,-6,cz,20+i,{look:[0,cz]});c.f.body.visible=false;c.hands=v=>{g2.position.set((v[0]+v[3])/2,(v[1]+v[4])/2-.55,(v[2]+v[5])/2)};
        sh.fl.push(Object.assign(c,{g:g2,flag:f,t0:.35+i*.3,s:i%2?1:-1,xs:11.2+(i>>1)*3.4,zs:8.2+(i>>1)*.6}))}
      if(sty.smoke)sh.smoke=entSmoke(sh,150);
      sh.cols=['#EDEEF0','#D9DBDF','#F6F6F6',lum(t.c1)>.08?shade(t.c1,.25):'#C9CCD2'];
      /* the team's own Entrance sound (07b team sounds) plays them out instead of the drumline; the opening kickoff then skips it */
      if(typeof sxPlay==='function'&&sxPlay(t,'entrance',{len:sh.dur+4})){if(typeof FS!=='undefined')FS.ent=S.game||S.home}else if(typeof drumline==='function')try{drumline(true)}catch(e){}},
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
      /* squad: hops, arms up, waving (staggered), louder once the banner is down; flag runners out and holding */
      const now=G3.t*1000,hype=sh.tear?1:.55;
      for(const c of sh.sq){const p=c.p,ph=(T*.85+c.i*.37)%3;if(c.hold){entSig(p,ph<1.4?'wave':'',now);p.z=0;continue}
        entSig(p,ph<1?'up':ph<2?'wave':'',now);p.z=ph<1?Math.max(0,Math.sin((T+c.i*.21)*7.2))*.26*hype:Math.max(0,Math.sin((T+c.i*.3)*5))*.05}
      for(const c of sh.fl){const p=c.p;if(T<c.t0){c.f.body.visible=false;c.g.visible=false;p.vx=p.vy=0;continue}c.f.body.visible=true;c.g.visible=true;
        const ox=p.x,oy=p.y,x=Math.min(c.xs,-3+(T-c.t0)*6.4),u=clamp((x+2.5)/(bx+1.5),0,1);p.x=x;p.y=cz+c.s*(1.2+(c.zs-1.2)*Math.sin(u*Math.PI/2));
        p.vx=dt>0?(p.x-ox)/dt:0;p.vy=dt>0?(p.y-oy)/dt:0;c.look=[p.x,cz];entSig(p,'up',now);c.flag.tick(T,x<c.xs?6.4:2.5)}
      entSolve(sh,sh.sq,dt);entSolve(sh,sh.fl.filter(c=>c.f.body.visible),dt);sh.poms.instanceMatrix.needsUpdate=true;
      if(sh.smoke){sh.smoke.tick(dt,T<5.4?(T>1.1&&T<3.4?50:26):T<7?10:0,sty.tunnel?-1.3:-2.5,.6,cz,sh.cols);   /* the tunnel mouth, then CO2 jets on the banner poles as it tears */
        if(sh.tear&&T-sh.tear<1.1&&sh.halves)for(const sd of [-1,1])for(let q=0;q<2;q++)sh.smoke.emit(bx+.3,.5+q*.8,cz+sd*6.3,'#F4F5F7',2.6)}
      /* cameras: on the banner from the field side, a tracking shot beside the team, a high crane to finish */
      let cut=0;if(T<3.7){const k=cerSeg(T,0,3.7);cerCam(cerLerp(22.5,19.5,k),cerLerp(1.45,1.7,k),cz-cerLerp(4.2,3.3,k),2,2.3,cz+.4,58)}
      else if(T<6.5){cut=1;const k=cerSeg(T,3.7,6.5),fx=clamp(lead-4,6,30);cerCam(cerLerp(4,22,k),3.1,cz+15.5,fx,1.1,cz,64)}
      else{cut=2;const k=cerSeg(T,6.5,sh.dur);cerCam(cerLerp(46,56,k),cerLerp(13,23,k),cz+cerLerp(30,42,k),cerLerp(20,24,k),0,cz,60)}
      if(cut!==sh.cut){if(sh.cut!=null)S.cutA=Math.max(S.cutA||0,.55);sh.cut=cut}}};
  sh.stop=sh=>{for(const c of [...(sh.sq||[]),...(sh.fl||[])])try{a3Drop(c.f)}catch(e){}};
  return cerStart(sh)}
/* after the opening flyover (08t g3Establish 'open'), or straight from the pregame show when the flyover is off */
if(typeof g3Establish==='function'){const _ge=g3Establish;g3Establish=function(kind,cb){
  if(kind==='open'&&cb&&entOn()&&S.home&&!LG.live){const go=cb;let ran=false;cb=()=>{if(ran)return;ran=true;if(!entStart(go))go()}}
  else if(kind==='half'&&cb&&typeof bandOn==='function'&&bandOn()&&S.home){const go=cb;let ran=false;cb=()=>{if(ran)return;ran=true;if(!bandStart(go))go()}}
  return _ge.call(this,kind,cb)}}
if(typeof SETTINGS_EXTRA!=='undefined')SETTINGS_EXTRA.push({card:'Broadcast',key:'entrance',label:'Team entrances',opts:[[1,'On'],[0,'Off']],def:1,bool:true,note:'3D: after the stadium flyover, the home team runs out through smoke, flags and a run-through banner. Tap to skip.'});
