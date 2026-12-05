/* =========================================================
   08u · 3D athletes (CFB27 style): skinned football players, officials, the ball and the penalty flag for the
   three.js scene (THREE r170 global). World: 1 unit = 1 yd, X = field x, Z = field y, Y = up (= engine z).
   ath3dFrame(group,now,dt)  creates (lazily) and updates every player in P, every official (08e), the thrown flag
     and the ball as children of `group`; adds no lights. ath3dReset() disposes everything (game over / new teams).
   FIGURE  a SkinnedMesh body (jersey over shoulder pads, sleeves, pants with stripes, socks + tape, cleats, gloves,
     skin) with one per-team material + atlas, a small skinned number mesh (front/back numbers, alpha-tested digit
     atlas, no shadow) and a rigid helmet (shell, stripes, decal, thin-bar facemask, optional visor, chin strap;
     per-team clearcoat material) → 3 draw calls (+2 shadow). Officials: one draw call (striped shirt, cap).
     15 bones: pelvis, waist, chest, neck, head, upper arm + forearm ×2, thigh + shin + foot ×2. Shapes are lofted
     elliptical cross-sections (sculpted profiles: quads, calves, deltoids, pads, glutes), weights blend across
     every joint. Body geometry is shared per (build, skin tone); width = BUILD × weight, height = pl.ht.
   ANIMATION  the 2D puppet's state machine (08d athPose / athPoseRef: stances, run cycle by distance travelled,
     backpedal, QB drop/aim/throw, catch, juke, spin, stiff arm, truck, hurdle, dive, blocks, swim/rip, tackles,
     falls, get-ups, celebrations, kicks, snaps, officials' signals) gives sagittal joint targets with the same
     lower/upper-body crossfades; 3D adds yaw from velocity (backpedal and shuffles keep the facing), roll into
     cuts from lateral acceleration, torso/hip counter-twist from the arm swing and stride, stance width, two-bone
     IK for legs (planted feet, full stride restored from the side-view foreshortening) and arms (hands converge on
     the ball, reach toward an arriving pass), the carrier's ball in the sideline-side arm, falls in the direction
     of the hit (prone or supine) lying on the turf. Per-figure state lives on p._a3-style records keyed by the
     roster player, so the 2D renderer's own animation state is untouched.
   SYNCED TACKLES  05c tkPair records the pairing on p.tk (wrap / dive / hit / drag picked from the contact angle, speed
     and size, pile joiners in order, broken / arm tackles); paired clips per role keep the bodies aligned (shared fall
     heading, roots anchored on the carrier, hands IK'd onto the partner's bones), see a3Tk.
   SHOULDERS  sleeves and deltoids ride the upper arm, the pad cap barely does; a raised hand moves the shoulder pivot up,
     out and back and keeps the hand outside the shoulder line, so raised and throwing arms clear the pads.
   HELMETS  stripes from the uniform (hs count, hc colour, edged in a uniform colour that reads on both). Side decal
     (a3HDec): t.uni.helmDecal logo | number | letter | none per team; unset → the team's imported logo when it has one
     (02c logoTexImage, dark variant on a dark shell, padding trimmed, ~40% of the shell height on each side, laid on
     the curvature by arc length, a3HLogo; the helmet atlas keeps the letter / star / bolt until the image arrives and
     whenever it fails, then both are repainted in place), else the set's decal. Number style: the player's number on
     both sides and low on the back (a3HNum).
   ========================================================= */
const A3_H0=2.056,A3_TAU=Math.PI*2,A3_AT=512;
const A3_PEL=0,A3_WST=1,A3_CHE=2,A3_NCK=3,A3_HED=4,A3_UAL=5,A3_FAL=6,A3_UAR=7,A3_FAR=8,A3_THL=9,A3_SHL=10,A3_FTL=11,A3_THR=12,A3_SHR=13,A3_FTR=14,A3_NB=15;
const A3={dp:null,da:0,g:null,figs:new Map(),teams:new Map(),geo:new Map(),res:new Set(),ref:null,ball:null,flag:null,fr:0,now:-1,bp:null,bv:null,spin:0,carH:null,det:0,an:4,aa:false};
/* DETAIL LEVEL (08v Settings › Quality: Performance 0, Balanced 1, Ultra 2; ath3dDetail): segments around every loft and
   tube × A3_DN, Catmull-Rom rings between the sculpted profile rows × A3_DR (smoother silhouettes and normals at the
   knees, calves, shoulders and helmet), 2× texture atlases and a cloth sheen on the uniforms at 2; jersey numbers use
   alpha-to-coverage under MSAA; textures take the preset's anisotropy */
const A3_DN=[1,1.34,1.5],A3_DR=[1,1,2];
function ath3dDetail(det,an,aa){det=Math.max(0,Math.min(2,det|0));an=an||4;aa=!!aa;if(A3.det===det&&A3.an===an&&A3.aa===aa)return false;A3.det=det;A3.an=an;A3.aa=aa;ath3dReset();return true}
const a3TK=()=>A3.det>=2?2:1;
function a3Sub(R,k){if(k<2||R.length<2)return R;const L=Math.max(...R.map(q=>q.length)),row=i=>R[Math.max(0,Math.min(R.length-1,i))],out=[];
  for(let i=0;i<R.length-1;i++){out.push(R[i]);const p0=row(i-1),p1=row(i),p2=row(i+1),p3=row(i+2);
    for(let s=1;s<k;s++){const t=s/k,t2=t*t,t3=t2*t,q=[];
      for(let j=0;j<L;j++){const a=p0[j]||0,b=p1[j]||0,c=p2[j]||0,d=p3[j]||0;q.push(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t2+(3*b-a-3*c+d)*t3))}   // missing offsets are 0, as in a3Loft
      q[1]=Math.max(q[1],0);q[2]=Math.max(q[2],0);out.push(q)}}
  out.push(R[R.length-1]);return out}
const A3_RG={JER:[0,0,256,192],SLV:[256,0,128,64],CAP:[384,0,128,64],SHO:[256,64,256,128],PAN:[0,192,256,128],SOK:[256,192,128,128],CLT:[384,192,128,64],GLV:[384,256,128,64],
  HTW:[384,256,64,64],HTB:[448,256,64,64],SHL:[0,0,256,192],FM:[0,192,64,64],VIS:[64,192,64,64],CS:[128,192,64,64],BL:[0,0,256,128]};
const a3SKA=i=>[i*128+4,324,56,56],a3SKF=i=>[i*128+64,320,64,64];
/* the free strip of the body atlas (y 384..512): two more faces per tone (1 clean-shaven, no eye black; 2 beard + smeared
   eye black), two extra skin tones (arm + face each), compression sleeves (dark, light: the arm skin's 56² box) and the
   gear cells. A player's arm / neck / face UVs are moved onto these per figure in the vertex shader (a3Patch) */
const a3FV=(i,v)=>[(i*2+v-1)*64,384,64,64],A3_XT=['#5E3A1C','#C68650'],a3XA=k=>[132+k*128,452,56,56],a3XF=k=>[192+k*128,448,64,64];
const A3_SLV=[[4,452,56,56],[68,452,56,56]],A3_GC={WB:[384,448,32,32],EP:[416,448,32,32],KB:[448,448,32,32],HW:[480,448,32,32],TW:[384,480,64,32],EP2:[448,480,32,32]};
/* helmet atlas: visor tints (smoke = A3_RG.VIS, clear, iridium) */
const A3_VC=[192,192,32,64],A3_VI=[224,192,32,64];
const a3S=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const a3W=x=>{while(x>Math.PI)x-=A3_TAU;while(x<-Math.PI)x+=A3_TAU;return x};
const A3WS=[0,0,0];
const a3w=(b0,b1,t)=>{A3WS[0]=b0;A3WS[1]=b1;A3WS[2]=t;return A3WS};

/* ---------- geometry builder: lofted elliptical rings and tubes, smooth normals, auto winding, 2-bone weights ---------- */
function a3Buf(){return {p:[],n:[],u:[],si:[],sw:[],ix:[],g:[]}}
function a3Loft(B,o){
  const dl=A3.det|0,R=a3Sub(o.r,A3_DR[dl]),nr=R.length,n=Math.max(3,Math.round((o.n||12)*A3_DN[dl])),c=o.c||[0,0,0],X=o.ax==='x',mir=o.mir?-1:1,rg=o.uv,AT=o.at||A3_AT,AH=o.ah||AT,b0=B.p.length/3,N1=n+1;
  const P=new Float64Array(nr*N1*3),C=new Float64Array(nr*3),UV=new Float64Array(nr*N1*2),h0=o.vr?o.vr[0]:R[0][0],h1=o.vr?o.vr[1]:R[nr-1][0];
  const full=!(o.a1!=null||R[0].length>5);
  for(let i=0;i<nr;i++){const q=R[i],h=q[0],ra=q[1],rb=q[2],oa=q[3]||0,ob=(q[4]||0)*mir,a0=q.length>5?q[5]:(o.a0||0),a1=q.length>6?q[6]:(o.a1!=null?o.a1:a0+A3_TAU);
    if(X){C[i*3]=c[0]+h;C[i*3+1]=c[1]+oa;C[i*3+2]=c[2]+ob}else{C[i*3]=c[0]+oa;C[i*3+1]=c[1]+h;C[i*3+2]=c[2]+ob}
    const v=(h-h0)/((h1-h0)||1);
    for(let j=0;j<=n;j++){const an=a0+(a1-a0)*j/n,am=an*mir,ca=Math.cos(am),sa=Math.sin(am),k=(i*N1+j)*3;
      if(X){P[k]=C[i*3];P[k+1]=C[i*3+1]+ra*ca;P[k+2]=C[i*3+2]+rb*sa;if(o.flat!=null&&P[k+1]<o.flat)P[k+1]=o.flat+(P[k+1]-o.flat)*.08}
      else{P[k]=C[i*3]+ra*ca;P[k+1]=C[i*3+1];P[k+2]=C[i*3+2]+rb*sa}
      const u=o.uf?o.uf(an):o.ua?(an-o.ua[0])/(o.ua[1]-o.ua[0]):j/n,vv=o.vfn?o.vfn(h):o.vf?1-v:v;UV[(i*N1+j)*2]=(rg[0]+rg[2]*u)/AT;UV[(i*N1+j)*2+1]=1-(rg[1]+rg[3]*vv)/AH}}
  const Nn=new Float64Array(P.length),g=(i,j,d)=>P[(i*N1+j)*3+d];
  for(let i=0;i<nr;i++)for(let j=0;j<=n;j++){
    const jp=j<n?j+1:(full?1:n),jm=j>0?j-1:(full?n-1:0),ip=Math.min(i+1,nr-1),im=Math.max(i-1,0);
    const ax=g(i,jp,0)-g(i,jm,0),ay=g(i,jp,1)-g(i,jm,1),az=g(i,jp,2)-g(i,jm,2),tx=g(ip,j,0)-g(im,j,0),ty=g(ip,j,1)-g(im,j,1),tz=g(ip,j,2)-g(im,j,2);
    let nx=ay*tz-az*ty,ny=az*tx-ax*tz,nz=ax*ty-ay*tx;const ci=(i===0&&nr>1)?1:(i===nr-1&&nr>1)?nr-2:i,k=(i*N1+j)*3;
    const dx=P[k]-C[ci*3],dy=P[k+1]-C[ci*3+1],dz=P[k+2]-C[ci*3+2];if(nx*dx+ny*dy+nz*dz<0){nx=-nx;ny=-ny;nz=-nz}
    let l=Math.hypot(nx,ny,nz);if(l<1e-12){nx=dx;ny=dy;nz=dz;l=Math.hypot(nx,ny,nz)||1}Nn[k]=nx/l;Nn[k+1]=ny/l;Nn[k+2]=nz/l}
  for(let q=0;q<nr*N1;q++){const x=P[q*3],y=P[q*3+1],z=P[q*3+2];B.p.push(x,y,z);B.n.push(Nn[q*3],Nn[q*3+1],Nn[q*3+2]);B.u.push(UV[q*2],UV[q*2+1]);
    const w=o.w(x,y,z);B.si.push(w[0],w[1],0,0);B.sw.push(1-w[2],w[2],0,0);B.g.push(o.gc||0)}
  /* winding from a middle quad vs its outward normal */
  const mi=Math.max(0,Math.min(nr-2,(nr-1)>>1)),mj=n>>1,A=(mi*N1+mj)*3,Bq=(mi*N1+mj+1)*3,Cq=((mi+1)*N1+mj)*3;
  const e1x=P[Bq]-P[A],e1y=P[Bq+1]-P[A+1],e1z=P[Bq+2]-P[A+2],e2x=P[Cq]-P[A],e2y=P[Cq+1]-P[A+1],e2z=P[Cq+2]-P[A+2];
  const fx=e1y*e2z-e1z*e2y,fy=e1z*e2x-e1x*e2z,fz=e1x*e2y-e1y*e2x,ccw=fx*Nn[A]+fy*Nn[A+1]+fz*Nn[A+2]>0;
  for(let i=0;i<nr-1;i++)for(let j=0;j<n;j++){const a=b0+i*N1+j,b=a+1,cc=a+N1,d=cc+1;if(ccw)B.ix.push(a,b,cc,b,d,cc);else B.ix.push(a,cc,b,b,cc,d)}
}
function a3Tube(B,pts,r,n,rg,w,AT,gc){
  n=Math.max(3,Math.round(n*A3_DN[A3.det|0]));const b0=B.p.length/3,N1=n+1,m=pts.length;AT=AT||256;
  let rx=0,ry=1,rz=0;
  for(let i=0;i<m;i++){const P0=pts[Math.max(0,i-1)],P1=pts[Math.min(m-1,i+1)],p=pts[i];let tx=P1[0]-P0[0],ty=P1[1]-P0[1],tz=P1[2]-P0[2];const tl=Math.hypot(tx,ty,tz)||1;tx/=tl;ty/=tl;tz/=tl;
    if(i===0&&Math.abs(ty)>.9){rx=1;ry=0}   /* first ring: a reference axis off the tangent; then the previous ring's axis is carried along */
    let ux=rx,uy=ry,uz=rz,sx=ty*uz-tz*uy,sy=tz*ux-tx*uz,sz=tx*uy-ty*ux;let sl=Math.hypot(sx,sy,sz);if(sl<1e-6){ux=1;uy=0;uz=0;sx=ty*uz-tz*uy;sy=tz*ux-tx*uz;sz=tx*uy-ty*ux;sl=Math.hypot(sx,sy,sz)||1}sx/=sl;sy/=sl;sz/=sl;
    ux=sy*tz-sz*ty;uy=sz*tx-sx*tz;uz=sx*ty-sy*tx;rx=ux;ry=uy;rz=uz;
    for(let j=0;j<=n;j++){const a=j/n*A3_TAU,ca=Math.cos(a),sa=Math.sin(a),nx=ux*ca+sx*sa,ny=uy*ca+sy*sa,nz=uz*ca+sz*sa;
      B.p.push(p[0]+nx*r,p[1]+ny*r,p[2]+nz*r);B.n.push(nx,ny,nz);B.u.push((rg[0]+rg[2]*(.2+.6*j/n))/AT,1-(rg[1]+rg[3]*(.2+.6*i/(m-1||1)))/AT);B.si.push(w,w,0,0);B.sw.push(1,0,0,0);B.g.push(gc||0)}}
  const A=b0*3;for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){const a=b0+i*N1+j,b=a+1,c=a+N1,d=c+1;
    const pa=a*3,pb=b*3,pc=c*3,e1x=B.p[pb]-B.p[pa],e1y=B.p[pb+1]-B.p[pa+1],e1z=B.p[pb+2]-B.p[pa+2],e2x=B.p[pc]-B.p[pa],e2y=B.p[pc+1]-B.p[pa+1],e2z=B.p[pc+2]-B.p[pa+2];
    const ok=(e1y*e2z-e1z*e2y)*B.n[pa]+(e1z*e2x-e1x*e2z)*B.n[pa+1]+(e1x*e2y-e1y*e2x)*B.n[pa+2]>0;if(ok)B.ix.push(a,b,c,b,d,c);else B.ix.push(a,c,b,b,c,d)}
  return A}
function a3Geo(B,skin){
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3));
  G.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));if(B.g.length*3===B.p.length&&B.g.some(v=>v))G.setAttribute('a3g',new THREE.Float32BufferAttribute(B.g,1));if(skin){G.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(B.si,4));G.setAttribute('skinWeight',new THREE.Float32BufferAttribute(B.sw,4))}
  G.setIndex(B.p.length/3>65535?new THREE.Uint32BufferAttribute(B.ix,1):new THREE.Uint16BufferAttribute(B.ix,1));G.computeBoundingSphere();A3.res.add(G);return G}

/* ---------- body builds (height units: 1 = standing height; rest pose: limbs straight down, facing +x, right = +z) ---------- */
function a3Dims(g,ref){const SW=ref?.112:.158*g-.045,HW=.082*Math.sqrt(g),J=new Float64Array(A3_NB*3);
  const S=(i,x,y,z)=>{J[i*3]=x;J[i*3+1]=y;J[i*3+2]=z};S(A3_PEL,0,.52,0);S(A3_WST,0,.61,0);S(A3_CHE,0,.71,0);S(A3_NCK,0,.815,0);S(A3_HED,0,.885,0);
  S(A3_UAL,0,.805,-SW);S(A3_FAL,0,.633,-SW);S(A3_UAR,0,.805,SW);S(A3_FAR,0,.633,SW);S(A3_THL,0,.52,-HW);S(A3_SHL,0,.275,-HW);S(A3_FTL,0,.04,-HW);S(A3_THR,0,.52,HW);S(A3_SHR,0,.275,HW);S(A3_FTR,0,.04,HW);
  const wz=g,wx=Math.pow(g,.85),bel=Math.max(0,g-1.1)*.22,sq=Math.sqrt;
  const TR=ref?[[.575,.074,.104,0],[.62,.078,.108,.004],[.67,.084,.115,.008],[.72,.09,.123,.01],[.765,.092,.13,.008],[.80,.088,.128,.004],[.826,.074,.108,0],[.845,.058,.074,0],[.858,.045,.052,0],[.864,.036,.042,0]]
    :[[.575,.073*wx,.106*wz,0],[.62,(.077+bel)*wx,.11*wz,.004+bel*.7],[.67,(.085+bel*.7)*wx,.121*wz,.008+bel*.4],[.72,.093*wx,.136*wz,.01],[.765,.099*wx,.15*wz,.008],
      [.80,.097*wx,.158*wz,.004],[.83,.087*wx,.14*wz,0],[.848,.066*wx,.09*wz,0],[.858,.05*sq(wx),.058*sq(wz),0],[.864,.04*sq(wx),.046*sq(wz),0]];
  return {g,ref,SW,HW,J,TR}}
const a3TW=y=>y<.63?a3w(A3_PEL,A3_WST,a3S(.565,.65,y)):a3w(A3_WST,A3_CHE,a3S(.665,.75,y));
function a3Body(kind,g,tone,capW){
  const ref=kind==='r',d=a3Dims(g,ref),B=a3Buf(),RG=A3_RG,tl=ref?1:Math.pow(g,1.15),ta=ref?.95:Math.pow(g,1.25),HW=d.HW,SW=d.SW,ska=a3SKA(tone),skf=a3SKF(tone);
  /* torso (jersey / striped shirt) */
  a3Loft(B,{r:d.TR.map(q=>[q[0],q[1],q[2],q[3]]),n:20,a0:Math.PI,uv:RG.JER,vf:1,w:(x,y)=>a3TW(y)});
  /* pants top with belt + glutes; its lower edge follows the thighs */
  const wz=ref?.96:g,sh=[[.432,.02,.03,0],[.44,.05,.07*wz,0],[.455,.07,.1*wz,-.002],[.485,.082,.12*wz,-.006],[.52,.088,.13*wz,-.01],[.56,.086,.124*wz,-.006],[.60,.081,.117*wz,0],[.618,.08,.115*wz,.004]];
  a3Loft(B,{r:sh.map(q=>[q[0],q[1]*(ref?1:Math.pow(g,.85)),q[2],q[3]]),n:20,a0:Math.PI,uv:RG.SHO,vf:1,w:(x,y,z)=>a3w(A3_PEL,z>0?A3_THR:A3_THL,a3S(.535,.445,y)*Math.min(1,Math.abs(z)/.06)*.85)});
  for(let s=-1;s<=1;s+=2){const L=s<0,TH=L?A3_THL:A3_THR,SH=L?A3_SHL:A3_SHR,FT=L?A3_FTL:A3_FTR,UA=L?A3_UAL:A3_UAR,FA=L?A3_FAL:A3_FAR,mir=L;
    /* thigh (pants, stripe on the outer side) */
    const th=[[.553,.08,.066,-.004,-.022],[.51,.087,.07,0,-.014],[.46,.084,.068,.006,-.006],[.41,.076,.062,.008,0],[.36,.066,.056,.007,.003],[.315,.057,.051,.005,.004],[.285,.055,.052,.009,.004],[.255,.05,.048,.004,.003],[.245,.046,.045,0,.002]];
    if(ref)th.push([.2,.046,.044,0,0],[.12,.044,.042,0,0],[.06,.042,.041,0,0],[.05,.04,.04,0,0]);
    a3Loft(B,{r:th.map(q=>[q[0],q[1]*tl,q[2]*tl,q[3],q[4]]),n:14,c:[0,0,s*HW],mir,uv:RG.PAN,vr:[.553,ref?.05:.245],w:(x,y)=>y>.45?a3w(A3_PEL,TH,a3S(.57,.47,y)):y>.2||!ref?a3w(TH,SH,a3S(.31,.25,y)):a3w(SH,FT,a3S(.075,.04,y))});
    /* shin + calf (sock, tape at the ankle) */
    if(!ref){const sk=[[.30,.04,.038,0],[.26,.04,.04,-.004],[.245,.04,.041,-.005],[.22,.052,.045,-.012],[.18,.047,.041,-.01],[.14,.038,.035,-.004],[.10,.031,.029,0],[.07,.029,.028,0],[.05,.031,.03,.002],[.04,.022,.022,.002]];
      a3Loft(B,{r:sk.map(q=>[q[0],q[1]*tl,q[2]*tl,q[3]]),n:12,c:[0,0,s*HW],mir,uv:RG.SOK,vr:[.30,.04],w:(x,y)=>y>.2?a3w(TH,SH,a3S(.31,.25,y)):a3w(SH,FT,a3S(.075,.04,y))})}
    /* cleat / shoe: flat sole */
    const ft=[[-.052,.01,.014,.02],[-.044,.022,.026,.027],[-.028,.031,.031,.034],[0,.036,.033,.037],[.03,.029,.035,.03],[.06,.022,.035,.023,.003],[.085,.017,.03,.018,.004],[.104,.011,.021,.013,.002],[.112,.003,.006,.012,0]];
    const fk=ref?.95:Math.pow(g,.5);
    a3Loft(B,{ax:'x',r:ft.map(q=>[q[0]*fk,q[1]*fk,q[2]*fk,q[3]*fk,(q[4]||0)*fk]),n:14,c:[0,0,s*HW],mir,flat:.004,uv:RG.CLT,w:(x,y)=>a3w(SH,FT,a3S(.075,.045,y))});
    /* upper arm (skin), deltoid under the pad */
    const ua=[[.835,.054,.054,0],[.80,.064,.06,0],[.76,.06,.054,.006],[.72,.054,.048,.006],[.68,.046,.042,.002],[.645,.04,.037,0],[.62,.036,.035,0]];
    a3Loft(B,{r:ua.map(q=>[q[0],q[1]*ta,q[2]*ta,q[3]]),n:12,c:[0,0,s*SW],mir,uv:ska,vf:1,gc:L?20:21,w:(x,y)=>y>.75?a3w(A3_CHE,UA,a3S(.87,.82,y)):a3w(UA,FA,a3S(.655,.615,y))});
    /* sleeve (jersey) */
    const sl=ref?[[.862,.05,.046],[.835,.064,.062],[.79,.064,.062],[.745,.06,.058],[.72,.059,.057],[.715,.053,.051]]:[[.866,.06,.055],[.835,.074,.072],[.79,.072,.069],[.755,.067,.064],[.735,.066,.063],[.73,.058,.056]];
    a3Loft(B,{r:sl.map(q=>[q[0],q[1]*ta,q[2]*ta]),n:12,c:[0,0,s*SW],mir,uv:RG.SLV,w:(x,y)=>a3w(A3_CHE,UA,a3S(.9,.84,y))});
    /* shoulder pad cap */
    if(!ref){const cp=[[.772,.074,.052],[.80,.09,.064],[.822,.085,.06],[.838,.066,.046],[.847,.036,.026],[.851,.006,.005]],kk=Math.pow(g,.9);
      a3Loft(B,{r:cp.map(q=>[q[0],q[1]*kk,q[2]*kk,0,.004]),n:14,c:[0,0,s*SW],mir,uv:RG.CAP,vf:1,w:(x,y,z)=>a3w(A3_CHE,UA,clamp((Math.abs(z)-SW+.004)/.06,0,1)*.2)})}
    /* forearm (skin) and glove / hand */
    const fa=[[.645,.038,.036,0],[.61,.043,.04,.003],[.575,.04,.036,.002],[.54,.033,.031,0],[.51,.027,.026,0],[.49,.025,.025,0]],tf=Math.pow(ta,.9);
    a3Loft(B,{r:fa.map(q=>[q[0],q[1]*tf,q[2]*tf,q[3]]),n:12,c:[0,0,s*SW],mir,uv:ska,vf:1,gc:L?20:21,w:(x,y)=>a3w(UA,FA,a3S(.655,.615,y))});
    const hd=[[.505,.025,.023,0,0],[.482,.028,.019,.002,-.002],[.46,.032,.018,.004,-.003],[.438,.032,.016,.005,-.004],[.418,.027,.014,.007,-.005],[.405,.018,.011,.008,-.006],[.4,.006,.005,.008,-.006]];
    a3Loft(B,{r:hd.map(q=>[q[0],q[1]*tf,q[2]*tf,q[3],q[4]]),n:10,c:[0,0,s*SW],mir,uv:ref?ska:RG.GLV,vf:1,w:()=>a3w(FA,FA,0)});
    const tb=[[.475,.012,.011,.03,-.012],[.45,.011,.01,.036,-.014],[.425,.006,.006,.038,-.014]];
    a3Loft(B,{r:tb.map(q=>[q[0],q[1]*tf,q[2]*tf,q[3],q[4]]),n:8,c:[0,0,s*SW],mir,uv:ref?ska:RG.GLV,vf:1,w:()=>a3w(FA,FA,0)});
    /* GEAR (players; each piece hidden per player by the a3g class + the look flags, see a3Look): wristband, padded elbow
       sleeve, knee brace; low-poly, in the body draw call */
    if(!ref){const GC=A3_GC,n0=Math.max(8,10-2*(2-A3.det)),uaw=(x,y)=>a3w(UA,FA,a3S(.655,.615,y));
      a3Loft(B,{r:[[.538,.0355,.0335],[.533,.037,.035],[.508,.0335,.0325],[.503,.031,.03]].map(q=>[q[0],q[1]*tf,q[2]*tf]),n:n0,c:[0,0,s*SW],mir,uv:GC.WB,vf:1,gc:L?1:2,w:()=>a3w(FA,FA,0)});
      a3Loft(B,{r:[[.68,.047,.044,.001],[.668,.051,.048,.002],[.64,.053,.05,.003],[.612,.052,.049,.003],[.596,.048,.045,.002],[.59,.045,.042,.002]].map(q=>[q[0],q[1]*ta,q[2]*ta,q[3]]),n:n0+2,c:[0,0,s*SW],mir,uv:GC.EP,vf:1,gc:L?3:4,w:uaw});
      a3Loft(B,{r:[[.335,.06,.057,.008,.003],[.326,.064,.06,.009,.003],[.3,.063,.059,.01,.004],[.27,.06,.057,.01,.004],[.236,.056,.053,.006,.003],[.226,.052,.05,.005,.003]].map(q=>[q[0],q[1]*tl,q[2]*tl,q[3],q[4]]),n:n0+2,c:[0,0,s*HW],mir,uv:GC.KB,vf:1,gc:L?5:6,w:(x,y)=>a3w(TH,SH,a3S(.31,.25,y))})}}
  /* towel tucked in the waistband (front, right hip) and a hand-warmer pouch round the belly (QBs, cold games) */
  if(!ref){const GC=A3_GC,xr=.088*Math.pow(g,.85),zr=.13*g,tx=xr*.86,tz=zr*.6;
    a3Loft(B,{r:[[.585,.004,.026,0],[.57,.0075,.033,.002],[.53,.0085,.036,.008],[.48,.008,.037,.016],[.44,.007,.035,.022],[.425,.004,.03,.022]],n:8,c:[tx,0,tz],uv:GC.TW,vf:1,gc:7,w:(x,y)=>a3w(A3_PEL,A3_THR,a3S(.52,.43,y)*.65)});
    const t0=d.TR[0],t1=d.TR[1],wxr=(t0[1]+t1[1])/2,wzr=(t0[2]+t1[2])/2;
    a3Loft(B,{r:[[.628,wxr-.004,wzr-.014,.012],[.62,wxr+.006,wzr-.01,.02],[.6,wxr+.012,wzr-.008,.024],[.578,wxr+.01,wzr-.009,.022],[.565,wxr-.002,wzr-.012,.014]],n:16,uv:GC.HW,vf:1,gc:8,w:(x,y)=>a3TW(y)})}
  /* neck + head */
  const nk=ref?1:Math.pow(g,1.4);
  a3Loft(B,{r:[[.80,.05*nk,.052*nk,0],[.84,.048*nk,.05*nk,0],[.87,.045*nk,.046*nk,.004],[.9,.043,.044,.006]],n:12,uv:ska,vf:1,gc:22,w:(x,y)=>y<.86?a3w(A3_CHE,A3_NCK,a3S(.80,.85,y)):a3w(A3_NCK,A3_HED,a3S(.875,.905,y))});
  const hdR=[[.862,.034,.03,.018],[.875,.05,.046,.014],[.9,.058,.053,.01],[.93,.062,.057,.006],[.955,.061,.058,.003],[.975,.052,.051,.001],[.99,.032,.032,0],[.997,.006,.006,0]];
  a3Loft(B,{r:hdR,n:16,a0:Math.PI,uv:skf,gc:22+!ref,uf:an=>clamp(.5+(an-A3_TAU)/2.6,0,1),vfn:h=>1-clamp((h-.862)/.096,0,1),w:()=>a3w(A3_HED,A3_HED,0)});
  {const HD=()=>a3w(A3_HED,A3_HED,0),fc=22+!ref;
    a3Loft(B,{r:[[.896,.002,.004,.063],[.899,.007,.01,.066],[.905,.0115,.0115,.0675],[.915,.0115,.0105,.067],[.928,.0075,.0075,.0655],[.938,.004,.0055,.0635]],n:8,uv:[skf[0]+30,skf[1]+18,4,14],gc:fc,w:HD});
    const bp=[];for(let i=0;i<=6;i++){const a=-.42+i*.14;bp.push([.0605*Math.cos(a)+.0035,.9445+.0012*Math.cos(a*3),.058*Math.sin(a)])}
    a3Tube(B,bp,.0042,6,[skf[0]+14,skf[1]+7,36,3],A3_HED,A3_AT,fc)}
  if(ref){/* ears, cap (crown + bill) */
    for(let s=-1;s<=1;s+=2)a3Loft(B,{r:[[.912,.004,.003],[.922,.014,.008],[.94,.015,.009],[.952,.006,.004]],n:8,c:[-.004,0,s*.056],uv:ska,w:()=>a3w(A3_HED,A3_HED,0)});
    const cr=capW?RG.HTW:RG.HTB;a3Loft(B,{r:[[.948,.066,.062,.002],[.962,.067,.063,.002],[.982,.058,.055,0],[.998,.036,.034,-.002],[1.008,.008,.008,-.002]],n:16,uv:cr,w:()=>a3w(A3_HED,A3_HED,0)});
    a3Loft(B,{r:[[.95,.004,.04,.04],[.951,.04,.05,.055],[.952,.004,.044,.075]].map(q=>[q[0],q[1],q[2],q[3]]),n:12,a0:-1.35,a1:1.35,uv:cr,w:()=>a3w(A3_HED,A3_HED,0)})}
  return {d,geo:a3Geo(B,true)}}
/* jersey numbers: conforming patches on the torso (front + back), digit atlas UVs, same skin weights as the torso */
function a3Num(d,num){
  const t=String(num==null?'':num).replace(/[^0-9]/g,'').slice(0,2);if(!t)return null;const B=a3Buf(),TR=d.TR;
  const at=y=>{let i=0;while(i<TR.length-2&&y>TR[i+1][0])i++;const a=TR[i],b=TR[i+1],w=clamp((y-a[0])/(b[0]-a[0]),0,1);return [a[1]+(b[1]-a[1])*w,a[2]+(b[2]-a[2])*w,a[3]+(b[3]-a[3])*w]};
  const put=(yc,hh,wd,back)=>{const n=t.length,gap=wd*.06,dw=(wd-gap*(n-1))/n,C=5,Rr=4;
    for(let k=0;k<n;k++){const dg=+t[k],b0=B.p.length/3,s0=-wd/2+k*(dw+gap);
      for(let ri=0;ri<=Rr;ri++)for(let ci=0;ci<=C;ci++){const y=yc+hh/2-hh*ri/Rr,[rx,rz,cx]=at(y),s=s0+dw*ci/C,a=back?Math.PI-s/rz:-s/rz,ca=Math.cos(a),sa=Math.sin(a);
        let nx=ca/rx,nz=sa/rz;const l=Math.hypot(nx,nz);nx/=l;nz/=l;B.p.push(cx+rx*ca+nx*.004,y,rz*sa+nz*.004);B.n.push(nx,0,nz);
        B.u.push((dg*51+4+43*ci/C)/512,1-(6+116*ri/Rr)/128);const w=a3TW(y);B.si.push(w[0],w[1],0,0);B.sw.push(1-w[2],w[2],0,0)}
      for(let ri=0;ri<Rr;ri++)for(let ci=0;ci<C;ci++){const a=b0+ri*(C+1)+ci,b=a+1,c=a+C+1,e=c+1;
        const pa=a*3,pb=b*3,pc=c*3,e1x=B.p[pb]-B.p[pa],e1y=B.p[pb+1]-B.p[pa+1],e1z=B.p[pb+2]-B.p[pa+2],e2x=B.p[pc]-B.p[pa],e2y=B.p[pc+1]-B.p[pa+1],e2z=B.p[pc+2]-B.p[pa+2];
        if((e1y*e2z-e1z*e2y)*B.n[pa]+(e1x*e2y-e1y*e2x)*B.n[pa+2]>0)B.ix.push(a,b,c,b,e,c);else B.ix.push(a,c,b,b,c,e)}}};
  put(.712,.1,t.length>1?.118:.062,false);put(.72,.125,t.length>1?.142:.076,true);
  /* sleeve (TV) numbers on the outer face of each sleeve, upright, reading front to back from that side; they ride the arm */
  const SL=[[.835,.074,.072],[.79,.072,.069],[.755,.067,.064],[.735,.066,.063]],ta=Math.pow(d.g,1.25);
  const rad=y=>{let i=0;while(i<SL.length-2&&y<SL[i+1][0])i++;const a=SL[i],b=SL[i+1],w=clamp((y-a[0])/(b[0]-a[0]),0,1);return [(a[1]+(b[1]-a[1])*w)*ta,(a[2]+(b[2]-a[2])*w)*ta]};
  for(let s=-1;s<=1;s+=2){const UA=s<0?A3_UAL:A3_UAR,n=t.length,hh=.043,yc=.777,wd=n>1?.07:.036,gap=wd*.08,dw=(wd-gap*(n-1))/n,C=4,Rr=3;
    for(let k=0;k<n;k++){const dg=+t[k],b0=B.p.length/3,x0=-wd/2+k*(dw+gap);
      for(let ri=0;ri<=Rr;ri++)for(let ci=0;ci<=C;ci++){const y=yc+hh/2-hh*ri/Rr,[ra,rb]=rad(y),x=s*(x0+dw*ci/C),q=Math.sqrt(Math.max(0,1-(x/ra)*(x/ra))),z=s*(d.SW+rb*q+.004);
        let nx=x/(ra*ra),nz=s*q/rb;const l=Math.hypot(nx,nz)||1;B.p.push(x,y,z);B.n.push(nx/l,0,nz/l);
        B.u.push((dg*51+4+43*ci/C)/512,1-(6+116*ri/Rr)/128);const w=a3w(A3_CHE,UA,a3S(.9,.84,y));B.si.push(w[0],w[1],0,0);B.sw.push(1-w[2],w[2],0,0)}
      for(let ri=0;ri<Rr;ri++)for(let ci=0;ci<C;ci++){const a=b0+ri*(C+1)+ci,b=a+1,c=a+C+1,e=c+1;
        const pa=a*3,pb=b*3,pc=c*3,e1x=B.p[pb]-B.p[pa],e1y=B.p[pb+1]-B.p[pa+1],e1z=B.p[pb+2]-B.p[pa+2],e2x=B.p[pc]-B.p[pa],e2y=B.p[pc+1]-B.p[pa+1],e2z=B.p[pc+2]-B.p[pa+2];
        if((e1y*e2z-e1z*e2y)*B.n[pa]+(e1x*e2y-e1y*e2x)*B.n[pa+2]>0)B.ix.push(a,b,c,b,e,c);else B.ix.push(a,c,b,b,c,e)}}}
  return a3Geo(B,true)}
/* helmet: shell lofted along x (stripe stays an even width over the crown), face opening, jaw guards, facemask bars, visor, chin strap */
const A3_HSH=[[-.094,.012,.012,-.004,0,2.5,-2.5],[-.084,.044,.042,-.008,0,2.48,-2.48],[-.066,.064,.06,-.011,0,2.42,-2.42],[-.04,.074,.07,-.012,0,2.36,-2.36],[-.012,.078,.074,-.011,0,2.3,-2.3],
    [.014,.078,.074,-.007,0,2.12,-2.12],[.036,.074,.071,-.003,0,1.32,-1.32],[.058,.066,.064,.003,0,1.1,-1.1],[.076,.052,.053,.008,0,1.02,-1.02],[.09,.031,.036,.013,0,1,-1],[.097,.008,.012,.016,0,1,-1]],A3_HC=[.004,.935,0];
function a3Helm(big,vis){
  const B=a3Buf(),RG=A3_RG,HW0=()=>a3w(A3_HED,A3_HED,0),c=A3_HC,UA=[2.55,-2.55],VR=[-.094,.1],sh=A3_HSH;
  a3Loft(B,{ax:'x',r:sh,n:22,c,uv:RG.SHL,at:256,ua:UA,vr:VR,w:HW0});
  for(let s=-1;s<=1;s+=2){const jg=[[.0,.078,.074,-.008,0,2.02,2.34],[.03,.075,.072,-.005,0,1.86,2.34],[.055,.069,.066,-.002,0,1.84,2.28],[.075,.058,.055,0,0,1.9,2.2]].map(q=>s>0?q:[q[0],q[1],q[2],q[3],q[4],-q[5],-q[6]]);
    a3Loft(B,{ax:'x',r:jg,n:5,c,uv:RG.SHL,at:256,ua:UA,vr:VR,w:HW0})}
  const arc=(y,R,th,x0,dy)=>{const p=[];for(let i=0;i<=10;i++){const t=-th+2*th*i/10;p.push([x0+R*Math.cos(t),y+(dy||0)*(1-Math.cos(t)),R*.97*Math.sin(t)])}return p};
  const r=.0055,FM=RG.FM;
  a3Tube(B,arc(.913,.083,1.12,.02,.01),r,6,FM,A3_HED);a3Tube(B,arc(.884,.074,1.02,.022,.012),r,6,FM,A3_HED);
  a3Tube(B,[[.096,.942,0],[.103,.925,0],[.103,.905,0],[.096,.884,0],[.086,.872,0]],r,6,FM,A3_HED);
  for(let s=-1;s<=1;s+=2){a3Tube(B,[[.02+.083*Math.cos(.62),.913+.01*(1-Math.cos(.62)),s*.083*.97*Math.sin(.62)],[.022+.074*Math.cos(.6),.884+.012*(1-Math.cos(.6)),s*.074*.97*Math.sin(.6)]],r,6,FM,A3_HED);
    a3Tube(B,[[.044,.945,s*.066],[.06,.928,s*.075],[.064,.913,s*.07]],r*.9,6,FM,A3_HED)}
  if(big){a3Tube(B,arc(.898,.08,1.05,.02,.01),r,6,FM,A3_HED);for(let s=-1;s<=1;s+=2)a3Tube(B,[[.02+.083*Math.cos(.3),.917,s*.083*.97*Math.sin(.3)],[.022+.074*Math.cos(.3),.885,s*.074*.97*Math.sin(.3)]],r,6,FM,A3_HED)}
  /* chin strap */
  a3Tube(B,[[.03,.878,-.062],[.06,.866,-.04],[.078,.86,0],[.06,.866,.04],[.03,.878,.062]],.0045,5,RG.CS,A3_HED);
  if(vis)a3Loft(B,{r:[[.918,.087,.085],[.95,.085,.083]],n:12,c:[.012,0,0],a0:-1.0,a1:1.0,uv:vis===2?A3_VC:vis===3?A3_VI:RG.VIS,at:256,w:HW0});
  return a3Geo(B,false)}
/* helmet numbers (decal style N): the player's number on both sides (upright, reading front to back from each side) and
   a small one low on the back, conformed to the shell (a3HR: the lofted rings at helmet-local x), digit atlas UVs;
   rigid on the head bone like the shell */
function a3HR(h){const R=A3_HSH;if(h<=R[0][0])return R[0];for(let i=0;i<R.length-1;i++){const a=R[i],b=R[i+1];if(h<=b[0]){const w=(h-a[0])/(b[0]-a[0]);return [h,a[1]+(b[1]-a[1])*w,a[2]+(b[2]-a[2])*w,a[3]+(b[3]-a[3])*w]}}return R[R.length-1]}
function a3HNum(num){
  const t=String(num==null?'':num).replace(/[^0-9]/g,'').slice(0,2);if(!t)return null;const B=a3Buf(),c=A3_HC,n=t.length,C=4,Rr=4,W=()=>0;
  const quad=(b0)=>{for(let ri=0;ri<Rr;ri++)for(let ci=0;ci<C;ci++){const a=b0+ri*(C+1)+ci,b=a+1,cc=a+C+1,e=cc+1;
    const pa=a*3,pb=b*3,pc=cc*3,e1x=B.p[pb]-B.p[pa],e1y=B.p[pb+1]-B.p[pa+1],e1z=B.p[pb+2]-B.p[pa+2],e2x=B.p[pc]-B.p[pa],e2y=B.p[pc+1]-B.p[pa+1],e2z=B.p[pc+2]-B.p[pa+2];
    if((e1y*e2z-e1z*e2y)*B.n[pa]+(e1z*e2x-e1x*e2z)*B.n[pa+1]+(e1x*e2y-e1y*e2x)*B.n[pa+2]>0)B.ix.push(a,b,cc,b,e,cc);else B.ix.push(a,cc,b,b,cc,e)}};
  const put=(x,y,z,nx,ny,nz,dg,ci,ri)=>{const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;B.p.push(x+nx*.0026,y+ny*.0026,z+nz*.0026);B.n.push(nx,ny,nz);B.u.push((dg*51+4+43*ci/C)/512,1-(6+116*ri/Rr)/128);B.si.push(A3_HED,A3_HED,0,0);B.sw.push(1,0,0,0)};
  /* sides: columns along the shell (x), rows down the side (angle from the crown) */
  const hh=.05,wd=n>1?.066:.034,gap=wd*.07,dw=(wd-gap*(n-1))/n;
  for(let s=-1;s<=1;s+=2)for(let k=0;k<n;k++){const dg=+t[k],b0=B.p.length/3,x0=-wd/2+k*(dw+gap);
    for(let ri=0;ri<=Rr;ri++)for(let ci=0;ci<=C;ci++){const h=-.006+s*(x0+dw*ci/C),q=a3HR(h),th=1.38+(ri/Rr-.5)*hh/q[2];
      put(c[0]+h,c[1]+q[3]+q[1]*Math.cos(th),s*q[2]*Math.sin(th),0,Math.cos(th)/q[1],s*Math.sin(th)/q[2],dg,ci,ri)}quad(b0)}
  /* back: a plane grid projected forward onto the rear of the shell */
  const bh=.028,bw=n>1?.04:.02,bg=bw*.08,bd=(bw-bg*(n-1))/n;
  for(let k=0;k<n;k++){const dg=+t[k],b0=B.p.length/3,z0=-bw/2+k*(bd+bg);
    for(let ri=0;ri<=Rr;ri++)for(let ci=0;ci<=C;ci++){const z=z0+bd*ci/C,y=.914+bh/2-bh*ri/Rr;let h=-.094;
      for(let st=0;st<60;st++){const q=a3HR(h),cy=c[1]+q[3],r=Math.hypot((y-cy)/q[1],z/q[2]);if(r<=1)break;h+=.0015}
      put(c[0]+h,y,z,(c[0]+h)/.0088,(y-.93)/.0064,z/.0056,dg,ci,ri)}quad(b0)}
  return a3Geo(B,false)}
/* helmet logo decal: one square patch per side, centred on the side, ~40% of the shell height, laid on the shell by arc
   length (rows down the side use the ellipse's local arc length, columns run along the shell) so the image keeps its
   aspect; uv 0..1 reads left to right from either side (never mirrored) */
function a3HLogo(){const B=a3Buf(),c=A3_HC,C=10,Rr=10,sz=.062,h0=-.012,t0=1.36;
  for(let s=-1;s<=1;s+=2){const b0=B.p.length/3,q0=a3HR(h0),L0=Math.hypot(q0[1]*Math.sin(t0),q0[2]*Math.cos(t0));
    for(let ri=0;ri<=Rr;ri++)for(let ci=0;ci<=C;ci++){const h=h0+s*sz*(ci/C-.5),q=a3HR(h),th=t0+(ri/Rr-.5)*sz/L0,ct=Math.cos(th),st=Math.sin(th);
      let nx=0,ny=ct/q[1],nz=s*st/q[2];const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
      B.p.push(c[0]+h+nx*.0032,c[1]+q[3]+q[1]*ct+ny*.0032,s*q[2]*st+nz*.0032);B.n.push(nx,ny,nz);B.u.push(ci/C,1-ri/Rr)}
    for(let ri=0;ri<Rr;ri++)for(let ci=0;ci<C;ci++){const a=b0+ri*(C+1)+ci,b=a+1,cc=a+C+1,e=cc+1;
      const pa=a*3,pb=b*3,pc=cc*3,e1x=B.p[pb]-B.p[pa],e1y=B.p[pb+1]-B.p[pa+1],e1z=B.p[pb+2]-B.p[pa+2],e2x=B.p[pc]-B.p[pa],e2y=B.p[pc+1]-B.p[pa+1],e2z=B.p[pc+2]-B.p[pa+2];
      if((e1y*e2z-e1z*e2y)*B.n[pa]+(e1z*e2x-e1x*e2z)*B.n[pa+1]+(e1x*e2y-e1y*e2x)*B.n[pa+2]>0)B.ix.push(a,b,cc,b,e,cc);else B.ix.push(a,cc,b,b,cc,e)}}
  return a3Geo(B,false)}
function a3BallGeo(){const B=a3Buf(),L=.153*1.12,R=.097*1.12,rs=[];for(let i=0;i<=14;i++){const x=-L+2*L*i/14,t=x/L,r=R*Math.pow(Math.max(0,1-t*t),.72)+.003;rs.push([x,r,r])}
  a3Loft(B,{ax:'x',r:rs,n:18,a0:-Math.PI,uv:[0,0,256,128],at:256,ah:128,w:()=>a3w(0,0,0)});return a3Geo(B,false)}
function a3FlagGeo(){const B=a3Buf(),W=()=>a3w(0,0,0);
  a3Loft(B,{r:[[-.03,.004,.004],[-.02,.03,.03],[0,.04,.04],[.02,.03,.03],[.03,.004,.004]],n:10,uv:[0,0,64,64],at:64,w:W});
  a3Loft(B,{ax:'x',r:[[.01,.004,.05],[.08,.014,.075,0,.01],[.16,.012,.07,-.005,-.01],[.22,.008,.05,-.01,0],[.24,.002,.02,-.01,0]],n:8,uv:[0,0,64,64],at:64,w:W});return a3Geo(B,false)}

/* ---------- textures (generated once per team / uniform) ---------- */
function a3Cv(w,h,k){k=k||1;const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const g=c.getContext('2d');if(k!==1)g.setTransform(k,0,0,k,0,0);return [c,g]}   // k: atlas scale (drawn in 1× units)
function a3Grain(g,r,a,n){const [x,y,w,h]=r;for(let i=0;i<n;i++){g.fillStyle=(i&1)?`rgba(0,0,0,${a})`:`rgba(255,255,255,${a})`;g.fillRect(x+Math.random()*w,y+Math.random()*h,1,1)}}
function a3Tex(cv){const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=A3.an||4;A3.res.add(t);return t}
const a3Fill=(g,c,r)=>{g.fillStyle=c;g.fillRect(r[0],r[1],r[2],r[3])};
/* one face (64² box f, tone t). The box spans the front ±75° of the head (u .5 = the nose) from under the helmet brim
   (v 0) to the chin (v 1): brim shadow and eye sockets, brows, eyes, nose, mouth, cheeks; o.eb eye black 0 none |
   1 stripes | 2 smear (solid, crisp edges), o.bd 0 clean | 1 stubble | 2 beard, o.br brow weight, o.ir iris */
function a3Face(g,f,t,o){const X=u=>f[0]+u*64,Y=v=>f[1]+v*64,el=(u,v,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(X(u),Y(v),rx,ry,0,0,A3_TAU);g.fill()};
  const hg=g.createLinearGradient(f[0],0,f[0]+64,0);hg.addColorStop(0,shade(t,-.3));hg.addColorStop(.22,shade(t,-.08));hg.addColorStop(.5,shade(t,.05));hg.addColorStop(.78,shade(t,-.08));hg.addColorStop(1,shade(t,-.3));g.fillStyle=hg;g.fillRect(f[0],f[1],64,64);
  el(.3,.5,6,5,'rgba(190,70,50,.08)');el(.7,.5,6,5,'rgba(190,70,50,.08)');
  const vg=g.createLinearGradient(0,Y(0),0,Y(1));vg.addColorStop(0,'rgba(0,0,0,.62)');vg.addColorStop(.12,'rgba(0,0,0,.3)');vg.addColorStop(.28,'rgba(0,0,0,.06)');vg.addColorStop(.4,'rgba(0,0,0,0)');vg.addColorStop(.86,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.3)');g.fillStyle=vg;g.fillRect(f[0],f[1],64,64);
  for(const u of [.385,.615]){const r=g.createRadialGradient(X(u),Y(.235),1,X(u),Y(.235),10);r.addColorStop(0,'rgba(25,12,6,.55)');r.addColorStop(.6,'rgba(25,12,6,.25)');r.addColorStop(1,'rgba(25,12,6,0)');g.fillStyle=r;g.fillRect(X(u)-11,Y(.235)-11,22,22)}
  const bw=o.br||1.7;g.fillStyle=shade(t,-.62);for(const s of [-1,1]){g.beginPath();g.moveTo(X(.5+s*.05),Y(.165));g.lineTo(X(.5+s*.2),Y(.15));g.lineTo(X(.5+s*.21),Y(.15)+bw);g.lineTo(X(.5+s*.05),Y(.165)+bw*1.15);g.closePath();g.fill()}
  for(const u of [.385,.615]){el(u,.245,3.5,1.5,'#e6dfd2');el(u,.245,1.4,1.4,o.ir||'#24170f');el(u-.004,.24,.45,.45,'rgba(255,255,255,.85)');g.fillStyle=shade(t,-.55);g.fillRect(X(u)-3.8,Y(.245)-2.1,7.6,1.1)}
  g.fillStyle=shade(t,.14);g.fillRect(X(.484),Y(.28),X(.516)-X(.484),Y(.49)-Y(.28));el(.5,.53,4.2,1.6,shade(t,-.34));el(.46,.53,1.2,.9,shade(t,-.55));el(.54,.53,1.2,.9,shade(t,-.55));
  g.fillStyle=shade(t,-.48);g.fillRect(X(.43),Y(.69),X(.57)-X(.43),1.5);g.fillStyle=shade(t,-.18);g.fillRect(X(.445),Y(.715),X(.555)-X(.445),1.4);
  if(o.bd){const bc=shade(t,o.bd>1?-.66:-.45);g.fillStyle=bc;g.globalAlpha=o.bd>1?.92:.4;g.beginPath();g.moveTo(X(.2),Y(.5));g.quadraticCurveTo(X(.22),Y(1.02),X(.5),Y(1.02));g.quadraticCurveTo(X(.78),Y(1.02),X(.8),Y(.5));
    g.lineTo(X(.66),Y(.62));g.quadraticCurveTo(X(.5),Y(.8),X(.34),Y(.62));g.closePath();g.fill();g.fillRect(X(.42),Y(.64),X(.58)-X(.42),2.4);g.globalAlpha=1}
  if(o.eb===1){g.fillStyle='#0b0907';for(const u of [.385,.615])g.fillRect(Math.round(X(u)-4.5),Math.round(Y(.32)),9,3)}
  else if(o.eb===2){g.fillStyle='#0b0907';for(const u of [.385,.615]){g.beginPath();g.moveTo(X(u-.085),Y(.3));g.lineTo(X(u+.085),Y(.3));g.lineTo(X(u+.06),Y(.4));g.lineTo(X(u-.06),Y(.4));g.closePath();g.fill()}}}
function a3Arm(g,a,t,y0){const gr=g.createLinearGradient(0,y0,0,y0+64);gr.addColorStop(0,shade(t,.06));gr.addColorStop(1,shade(t,-.08));g.fillStyle=gr;g.fillRect(a[0],a[1],a[2],a[3]);a3Grain(g,a,.05,260)}
function a3Skin(g){for(let i=0;i<4;i++){const t=athHex((typeof TONES!=='undefined'&&TONES[i])||'#A8693A');
  a3Arm(g,[i*128,320,64,64],t,320);a3Face(g,a3SKF(i),t,{eb:1});a3Face(g,a3FV(i,1),t,{eb:0,bd:i<2?1:0,br:1.8});a3Face(g,a3FV(i,2),t,{eb:2,bd:2,br:2.2,ir:i>2?'#3d5a6e':null})}
  for(let k=0;k<2;k++){const t=A3_XT[k],a=a3XA(k);a3Arm(g,[a[0]-4,448,64,64],t,448);a3Face(g,a3XF(k),t,{eb:k?0:1,bd:k?1:0})}}
/* jersey / helmet number fonts (10c nf: '' block, a athletic slab serif, r rounded): [font, x squeeze, round-fill stroke] */
const A3_NF={'':['900 118px "Futura-CondensedExtraBold","Arial Black","Helvetica Neue",Arial,sans-serif',.62,0],a:['900 112px "Rockwell-ExtraBold","Rockwell","Superclarendon","Clarendon","Georgia","DejaVu Serif",serif',.6,0],
  r:['900 112px "ArialRoundedMTBold","Arial Rounded MT Bold","Nunito","Varela Round","Helvetica Neue",Arial,sans-serif',.64,5]};
/* ten digits on a 512×128 strip (51 px cells), fill + outline (ol null: none) */
function a3Digits(g,nf,fill,ol,olw,sq){const F=A3_NF[nf]||A3_NF[''];g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  for(let i=0;i<10;i++){g.save();g.translate(i*51+25.5,66);g.scale(F[1]*(sq||1),1);g.font=F[0];const d=String(i);
    if(ol){g.lineWidth=olw+F[2];g.strokeStyle=ol;g.strokeText(d,0,0)}if(F[2]){g.lineWidth=F[2];g.strokeStyle=fill;g.strokeText(d,0,0)}g.fillStyle=fill;g.fillText(d,0,0);g.restore()}}
function a3TeamTex(team,U){
  const tk=a3TK(),[cv,g]=a3Cv(512,512,tk),RG=A3_RG,J=athHex(U.j),N=athHex(U.n),Pn=athHex(U.p),PC=athHex(U.pc),P2=athHex(U.pc2||U.pc),K=athHex(U.k),SC=athHex(U.sc||U.n),jl=lum(J);
  const JV=athHex(U.jv||U.j),JY=athHex(U.jy||U.jv||U.j),c1=athHex(team.c1||'#33415E');
  const trim=contrasty(SC,J)?SC:contrasty(N,J)?N:inkOn(J),gl=athHex(U.gv||(jl>.8?team.c1:contrasty(N,J)?N:inkOn(J))),tape=lum(K)<.45?'#f1f1ee':'#1c1d21';
  /* jersey: side panels (jp, else a shade of the body), collar (jc, else the trim), fabric mesh */
  const R=RG.JER;a3Fill(g,J,R);g.fillStyle=U.jp?athHex(U.jp):shade(J,jl>.7?-.07:-.13);for(const u of [.25,.75])g.fillRect(R[0]+(u-.055)*256,R[1]+30,.11*256,R[3]-30);
  g.fillStyle=U.jc?athHex(U.jc):trim;g.fillRect(R[0],R[1],256,9);g.beginPath();g.moveTo(R[0]+128-26,R[1]);g.lineTo(R[0]+128,R[1]+34);g.lineTo(R[0]+128+26,R[1]);g.lineTo(R[0]+128+17,R[1]);g.lineTo(R[0]+128,R[1]+22);g.lineTo(R[0]+128-17,R[1]);g.fill();
  g.fillStyle=jl>.5?'rgba(0,0,0,.045)':'rgba(255,255,255,.045)';for(let y=12;y<192;y+=3)for(let x=(y%6?0:1.5);x<256;x+=3)g.fillRect(x,y,1,1);a3Grain(g,R,.05,1400);
  /* sleeves (jv) with stripes at the hem; shoulder caps (jy) */
  const S=RG.SLV;a3Fill(g,JV,S);const ns=U.sl|0;g.fillStyle=athHex(U.sc||trim);for(let i=0;i<Math.min(3,ns);i++)g.fillRect(S[0],S[1]+40-i*8,128,ns>2?4:5);g.fillStyle=shade(JV,-.2);g.fillRect(S[0],S[1]+58,128,6);
  a3Fill(g,JY,RG.CAP);a3Grain(g,RG.CAP,.05,300);
  /* pants top (belt) and thighs (side stripes: 1 wide, 2 twin, 3 a centre stripe flanked by pinstripes; pc2 the second / flank colour) */
  const stripes=(r,us,vt)=>{const n=U.ps|0;if(!n)return;for(const u of us){const cx=r[0]+u*r[2];if(n===1){g.fillStyle=PC;g.fillRect(cx-5,r[1]+vt,10,r[3]-vt)}
    else if(n===2){g.fillStyle=PC;g.fillRect(cx-6,r[1]+vt,5,r[3]-vt);g.fillStyle=P2;g.fillRect(cx+1,r[1]+vt,5,r[3]-vt)}
    else{g.fillStyle=PC;g.fillRect(cx-3.5,r[1]+vt,7,r[3]-vt);g.fillStyle=P2;g.fillRect(cx-9,r[1]+vt,3.5,r[3]-vt);g.fillRect(cx+5.5,r[1]+vt,3.5,r[3]-vt)}}};
  const H=RG.SHO;a3Fill(g,Pn,H);stripes(H,[.25,.75],18);g.fillStyle=lum(Pn)>.6?'#26272b':shade(Pn,-.5);g.fillRect(H[0],H[1],256,16);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(H[0],H[1]+16,256,2);
  const Pp=RG.PAN;a3Fill(g,Pn,Pp);stripes(Pp,[.25],0);g.fillStyle=shade(Pn,-.12);g.fillRect(Pp[0],Pp[1]+118,256,10);a3Grain(g,H,.035,500);a3Grain(g,Pp,.035,500);
  /* socks (ks 0 solid, 1 striped tops, 2 stirrups over a white sanitary) + tape; u 0/1 = front, .5 = back */
  const So=RG.SOK,ks=U.ks|0,KC=athHex(U.kc||(contrasty(trim,K)?trim:inkOn(K)));a3Fill(g,K,So);
  if(ks===1){g.fillStyle=KC;g.fillRect(So[0],So[1]+12,128,6);g.fillRect(So[0],So[1]+24,128,6)}
  else if(ks===2){g.save();g.beginPath();g.rect(So[0],So[1],128,86);g.clip();g.fillStyle='#f2f2ef';for(const u of [0,.5,1]){g.beginPath();g.ellipse(So[0]+u*128,So[1]+90,19,36,0,0,A3_TAU);g.fill()}
    g.strokeStyle=KC;g.lineWidth=3;for(const u of [0,.5,1]){g.beginPath();g.ellipse(So[0]+u*128,So[1]+90,20.5,37.5,0,Math.PI,A3_TAU);g.stroke()}g.restore()}
  else if(lum(K)>.75&&U.j){g.fillStyle=c1;g.fillRect(So[0],So[1]+22,128,6)}
  g.fillStyle=tape;g.fillRect(So[0],So[1]+86,128,42);g.fillStyle='rgba(0,0,0,.12)';for(let y=90;y<128;y+=7)g.fillRect(So[0],So[1]+y,128,1);
  /* cleats (cl, else white / black against the socks): sole band, side accent */
  const CL=athHex(U.cl||tape),Cl=RG.CLT;a3Fill(g,CL,Cl);g.fillStyle=lum(CL)>.5?'#9a9ca0':'#0c0c0e';g.fillRect(Cl[0]+.36*128,Cl[1],.28*128,64);g.fillStyle=contrasty(c1,CL)?c1:inkOn(CL);g.fillRect(Cl[0]+.2*128,Cl[1]+22,10,26);g.fillRect(Cl[0]+.8*128-10,Cl[1]+22,10,26);
  const Gv=RG.GLV;a3Fill(g,gl,Gv);g.fillStyle='rgba(255,255,255,.18)';g.fillRect(Gv[0],Gv[1]+52,128,12);
  a3Skin(g);
  /* gear: compression sleeves (dark / light), wristband, padded elbow sleeve, knee brace, hand warmer, towel */
  const dk=lum(J)<.3&&!contrasty(J,'#141518')?J:'#141518';a3Fill(g,dk,[0,448,64,64]);a3Fill(g,'#EEEEEC',[64,448,64,64]);a3Grain(g,[0,448,128,64],.05,300);
  const GC=A3_GC,acc=contrasty(c1,J)?c1:athHex(team.c2||'#FFFFFF'),wb=jl>.6?acc:'#F1F1EE';
  a3Fill(g,wb,GC.WB);g.fillStyle=contrasty(acc,wb)?acc:shade(wb,-.4);g.fillRect(GC.WB[0],GC.WB[1]+13,32,5);
  const ep=jl>.55?'#ECECEA':'#18191D';a3Fill(g,ep,GC.EP);g.fillStyle=lum(ep)>.5?'rgba(0,0,0,.16)':'rgba(255,255,255,.12)';for(let i=4;i<32;i+=6)g.fillRect(GC.EP[0],GC.EP[1]+i,32,1.5);for(let i=5;i<32;i+=8)g.fillRect(GC.EP[0]+i,GC.EP[1],1.5,32);
  const kb=GC.KB;a3Fill(g,'#202226',kb);g.fillStyle='#b9bec6';g.fillRect(kb[0]+6,kb[1],3,32);g.fillRect(kb[0]+23,kb[1],3,32);g.fillStyle='#3a3d44';g.fillRect(kb[0],kb[1]+3,32,5);g.fillRect(kb[0],kb[1]+24,32,5);
  const hw=GC.HW;a3Fill(g,lum(J)<.12?'#E6E6E3':'#1b1c20',hw);g.fillStyle=contrasty(acc,J)?acc:inkOn(J);g.fillRect(hw[0],hw[1]+8,32,3);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(hw[0],hw[1]+26,32,6);
  const tw=GC.TW;a3Fill(g,'#F4F4F1',tw);a3Grain(g,tw,.07,260);g.fillStyle=c1;g.fillRect(tw[0],tw[1]+24,64,4);g.fillStyle='rgba(0,0,0,.08)';for(let x=2;x<64;x+=4)g.fillRect(tw[0]+x,tw[1],1,32);
  a3Fill(g,'#2a2c31',GC.EP2);
  /* digits (transparent background) */
  const [dc,dg]=a3Cv(512,128,tk),ol=U.no||(lum(N)>.55?shade(J,-.45):'rgba(255,255,255,.75)');a3Digits(dg,U.nf||'',N,ol,12);
  /* helmet: shell + stripes + side decal (a3HelmPaint, repainted without the decal once an imported logo arrives) */
  const [hc,hg]=a3Cv(256,256,tk),hd=a3HDec(team,U),Hh=athHex(U.h);a3HelmPaint(hg,team,U,hd);let hdig=null;
  /* style N: the player's number on the sides and the back, a per-player mesh (a3HNum) with its own digit atlas */
  if(hd==='N'){const [hc2,hg2]=a3Cv(512,128,tk),dcol=athHex(U.dc||U.hc||'#ffffff');a3Digits(hg2,U.nf||'',dcol,shade(Hh,lum(Hh)>.5?-.55:-.45),13,1.065);hdig=a3Tex(hc2)}
  return {body:a3Tex(cv),dig:a3Tex(dc),helm:a3Tex(hc),hg,hdig,dk:hd}}
/* the helmet side decal: t.uni.helmDecal (logo | number | letter | none, per team) wins; unset -> the team's imported logo
   when it has one (unless this set's decal was picked by hand in the editor), else the set's decal (10c d). 'G' = logo:
   until the image arrives (or when it fails) the set's own decal or the team letter is painted */
function a3HDec(team,U){const o=team&&team.uni&&team.uni.helmDecal,lg=typeof teamLogoURL==='function'&&!!teamLogoURL(team);
  if(U.dHand||team&&team.uni&&U.set&&team.uni[U.set]&&team.uni[U.set].d!=null)return U.d==='G'&&!lg?'L':U.d||'L';   /* picked by hand for this set */
  if(o==='logo')return lg?'G':U.d&&U.d!=='G'&&U.d!=='N'&&U.d!=='X'?U.d:'L';if(o==='number')return 'N';if(o==='letter')return 'L';if(o==='none')return 'X';
  const ed=!!(team&&team.uni&&U.set&&team.uni[U.set]&&team.uni[U.set].d!=null);if(lg&&!ed)return 'G';return U.d==='G'&&!lg?'L':U.d||'L'}
/* paint the helmet atlas: shell, stripes, side decal (dk; 'G' paints the letter fallback, 'GX' nothing: the logo mesh
   shows), facemask, visor, chin strap */
function a3HelmPaint(hg,team,U,dk){const RG=A3_RG,Hh=athHex(U.h),hs=U.hs|0,hcol=athHex(U.hc||'#ffffff'),hc2=athHex(U.hc2||U.hc||'#ffffff');hg.clearRect(0,0,256,256);a3Fill(hg,Hh,RG.SHL);
  if(U.hf==='x'){a3Grain(hg,RG.SHL,.09,2600);a3Grain(hg,RG.SHL,.05,2600)}   /* metallic flake */
  /* stripes (uniform hs / hc): 1 a wide centre stripe, 2 twin stripes, 3 a centre stripe flanked by pinstripes; edged in
     the first uniform colour that reads on both the stripe and the shell (decal, numbers, jersey, team colours) */
  /* he: the edge colour ('' auto, X none); hc2: the second (double) / flanking (triple) stripes */
  if(hs){const ac=U.he==='X'?null:U.he?athHex(U.he):[U.dc,U.n,U.j,team.c2,team.c1].map(athHex).find(q=>q!==hcol&&q!==Hh&&contrasty(q,hcol)&&contrasty(q,Hh))||null,bar=(x,w,q)=>{hg.fillStyle=q;hg.fillRect(x-w/2,0,w,192)};
    if(hs===1){if(ac)bar(128,22,ac);bar(128,16,hcol)}
    else if(hs===2){for(const d of [-9,9]){if(ac)bar(128+d,10,ac);bar(128+d,6,d<0?hcol:hc2)}}
    else{if(ac)bar(128,15,ac);bar(128,10,hcol);for(const d of [-14,14]){if(ac)bar(128+d,7,ac);bar(128+d,4,hc2)}}}
  if(dk!=='N'&&dk!=='X'&&dk!=='GX'){const dcol=athHex(U.dc||hcol);let bd=null;if(dk==='M'&&typeof bdgCanvas==='function'){try{bd=bdgCanvas(team,64*a3TK(),true)}catch(e){bd=null}}
    for(const side of [1,-1]){hg.save();hg.translate((side>0?.2:.8)*256,.47*192);hg.rotate(side*Math.PI/2);
      if(bd)hg.drawImage(bd,-24,-27,48,54);
      else{hg.fillStyle=dcol;hg.strokeStyle=shade(Hh,-.45);hg.lineWidth=4;hg.lineJoin='round';
        if(dk==='S'){hg.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?9:22;hg.lineTo(Math.cos(a)*r,Math.sin(a)*r)}hg.closePath();hg.stroke();hg.fill()}
        else if(dk==='B'){hg.beginPath();const P=[[6,-24],[-14,3],[-1,3],[-6,24],[15,-5],[2,-5]];P.forEach((q,i)=>i?hg.lineTo(q[0],q[1]):hg.moveTo(q[0],q[1]));hg.closePath();hg.stroke();hg.fill()}
        else{hg.font='900 46px -apple-system,"Helvetica Neue",Arial,sans-serif';hg.textAlign='center';hg.textBaseline='middle';const t=String(team.abbr||'U')[0];hg.strokeText(t,0,2);hg.fillText(t,0,2)}}
      hg.restore()}}
  a3Fill(hg,athHex(U.m||'#888888'),RG.FM);const vg=hg.createLinearGradient(0,192,0,256);vg.addColorStop(0,'#3a4452');vg.addColorStop(1,'#101318');hg.fillStyle=vg;hg.fillRect(64,192,64,64);
  const vc=hg.createLinearGradient(0,192,0,256);vc.addColorStop(0,'#9aa6b4');vc.addColorStop(.45,'#56606c');vc.addColorStop(1,'#2a3038');hg.fillStyle=vc;hg.fillRect(192,192,32,64);
  const vi=hg.createLinearGradient(0,192,0,256);vi.addColorStop(0,'#e2b04a');vi.addColorStop(.4,'#c0563a');vi.addColorStop(.75,'#3a5fc8');vi.addColorStop(1,'#141a33');hg.fillStyle=vi;hg.fillRect(224,192,32,64);
  hg.fillStyle='rgba(255,255,255,.3)';hg.fillRect(192,203,64,3);
  a3Fill(hg,lum(Hh)>.7?'#2a2b2f':'#ececec',RG.CS)}
/* roughness for the shared body atlas layout (G channel): matte jersey mesh, a sheen on the pants, sweat-glossy skin */
function a3Rough(){if(A3.rough)return A3.rough;const [cv,g]=a3Cv(128,128),RG=A3_RG,q=r=>[r[0]/4,r[1]/4,r[2]/4,r[3]/4];g.fillStyle='rgb(200,200,200)';g.fillRect(0,0,128,128);
  for(const r of [RG.SHO,RG.PAN])a3Fill(g,'rgb(140,140,140)',q(r));a3Fill(g,'rgb(170,170,170)',q(RG.CLT));a3Fill(g,'rgb(160,160,160)',q(RG.GLV));
  for(let i=0;i<4;i++){a3Fill(g,'rgb(118,118,118)',q(a3SKA(i)));a3Fill(g,'rgb(112,112,112)',q(a3SKF(i)))}
  const t=new THREE.CanvasTexture(cv);t.anisotropy=A3.an||4;A3.rough=t;A3.res.add(t);return t}
const A3_MK=['mb','mn','mh','mhn','mhl'];
function a3Team(team){
  const U=uniColorsC(team),hd=a3HDec(team,U),lk=hd==='G'?a3LogoKey(team,U):'';let e=A3.teams.get(team);if(e&&e.U===U&&e.hd===hd&&e.lk===lk)return e;
  if(e){e.dead=true;for(const k of A3_MK)if(e[k])e[k].dispose()}
  e=a3TmMake(team,U,hd,lk,typeof g3EnvTex==='function'?g3EnvTex():null);e.cached=true;
  for(const k of A3_MK)if(e[k])A3.res.add(e[k]);A3.teams.set(team,e);return e}
/* the materials of one uniform set: body (atlas + roughness, per-player gear / face flags: a3Patch), numbers, helmet
   (finish: matte, gloss, chrome, metallic flake), helmet numbers, helmet logo */
function a3TmMake(team,U,hd,lk,env){
  const T=a3TeamTex(team,U),hf=U.hf||'g',hi=A3.det>=2,HF={m:[.52,.04,0,.5],g:[.26,.04,1,1.1],c:[.12,.9,1,1.25],x:[.3,.6,1,1.2]}[hf]||[.26,.04,1,1.1];
  /* detail 2: a soft cloth sheen on jersey mesh and pants (skin keeps its own roughness from the atlas), crisper helmet clearcoat */
  const e={U,hd,lk,T,lgOK:false,dead:false,mb:hi?new THREE.MeshPhysicalMaterial({map:T.body,roughness:.74,metalness:0,sheen:.3,sheenRoughness:.6,sheenColor:new THREE.Color(.75,.75,.75)}):new THREE.MeshStandardMaterial({map:T.body,roughness:.74,metalness:0}),
    mn:new THREE.MeshStandardMaterial({map:T.dig,alphaTest:.5,alphaToCoverage:A3.aa,roughness:.6,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),
    mh:new THREE.MeshPhysicalMaterial({map:T.helm,roughness:HF[0],metalness:HF[1],clearcoat:HF[2],clearcoatRoughness:hi?.03:hf==='x'?.07:.05,side:THREE.DoubleSide,envMap:env,envMapIntensity:HF[3]*(hi?1.12:1)})};
  e.mb.roughnessMap=a3Rough();e.mb.roughness=1;e.mb.onBeforeCompile=a3Patch;
  e.mhn=T.hdig?new THREE.MeshPhysicalMaterial({map:T.hdig,alphaTest:.5,roughness:hf==='m'?.5:.3,metalness:0,clearcoat:hf==='m'?0:.8,clearcoatRoughness:.08,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}):null;
  if(typeof g3lAth==='function')g3lAth(e,T,hf,HF);   // 08v-look: Realistic cloth, skin, helmets
  if(hd==='G')a3LogoLoad(team,U,e,T,hf);
  return e}
/* free an uncached set (studio): materials + their textures */
function a3TmFree(e){if(!e)return;e.dead=true;for(const k of A3_MK)if(e[k]){const m=e[k];if(m.map){m.map.dispose();A3.res.delete(m.map)}m.dispose();A3.res.delete(m)}}
/* PER-PLAYER LOOK on the shared body (one draw call): the body geometry carries every gear piece and an a3g class per vertex
   (1..8 gear bits, 20/21 arm skin L/R, 22 neck, 23 face); the figure's bone texture has 4 spare texels after the 15 bones
   (8×8 RGBA float), so texel 60 holds the gear mask and 61-62 the UV shifts of the arms (sleeves, extra tones), neck and
   face (variant / extra tone). Hidden gear collapses to a point after skinning (also in the shadow pass: a3DepthMat). */
const A3_PV=`#ifdef USE_SKINNING
attribute float a3g;
vec4 a3Fl(int k){int s=textureSize(boneTexture,0).x;int j=60+k;return texelFetch(boneTexture,ivec2(j%s,j/s),0);}
#endif`;
function a3Patch(sh){sh.vertexShader=sh.vertexShader.replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n'+A3_PV)
  .replace('#include <uv_vertex>',`#include <uv_vertex>
#ifdef USE_SKINNING
int a3k=int(a3g+.5);
#ifdef USE_MAP
if(a3k>=20){vec4 q=a3k<22?a3Fl(1):a3Fl(2);vMapUv+=(a3k==20||a3k==22)?q.xy:q.zw;}
#endif
#endif`).replace('#include <skinning_vertex>',`#include <skinning_vertex>
#ifdef USE_SKINNING
if(a3k>0&&a3k<20){int m=int(a3Fl(0).x+.5);if(((m>>(a3k-1))&1)==0)transformed=vec3(0.);}
#endif`)}
function a3DepthMat(){if(A3.dm)return A3.dm;const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.onBeforeCompile=a3Patch;A3.dm=m;A3.res.add(m);return m}
/* the look of a player, seeded by his id (the same every game; sleeves and visor follow the 2D figure's bits): m gear mask
   (1/2 wristband L/R, 4/8 elbow sleeve, 16/32 knee brace, 64 towel, 128 hand warmer), face 0 eye black | 1 clean | 2 beard,
   xt extra tone -1|0|1, sl [L,R] sleeve -1 none | 0 dark | 1 light, vis 0 | 1 smoke | 2 clear | 3 iridium */
function a3Look(p,pl,cold){
  const acc=(p._acc||((pl.id|0)*2654435761))>>>0,role=p.role||'',tone=(pl.tone|0)&3;let h=(acc^0x9E3779B9)>>>0;
  const r=()=>{h=Math.imul(h^(h>>>15),0x2C1B3C6D)>>>0;h=Math.imul(h^(h>>>12),0x297A2D39)>>>0;h=(h^(h>>>15))>>>0;return h/4294967296};
  const big=role==='OL'||role==='DL',skill=role==='WR'||role==='CB'||role==='S'||role==='RB',qb=role==='QB',kk=role==='K'||role==='P',mid=role==='LB'||role==='TE';
  const L={m:0,face:0,xt:-1,sl:[-1,-1],vis:0},on=(b,pr)=>{if(r()<pr)L.m|=b},pair=(b,pr,one)=>{const q=r();if(q<pr)L.m|=b*3;else if(q<pr+one)L.m|=r()<.5?b:b*2};
  const slv=(acc>>4)%5;if(slv===1||slv===2)L.sl=[slv-1,slv-1];else if(!kk&&r()<(big?.2:.14)){L.sl[r()<.5?0:1]=r()<.6?0:1}
  if(qb){on(1,.72);on(2,.18);on(8,.2);on(64,.55);if(cold)on(128,.65)}
  else if(big){pair(4,role==='OL'?.45:.32,.15);pair(16,role==='OL'?.5:.18,.08);pair(1,.2,.15);on(64,role==='OL'?.4:.25)}
  else if(mid){pair(4,.25,.1);pair(1,.3,.2);pair(16,.06,.05);on(64,.1)}
  else if(skill){pair(1,.38,.22);pair(4,.08,.06);on(64,role==='RB'?.25:.12)}
  else if(kk)pair(1,.1,.1);
  const q=r();L.face=q<(big?.4:.46)?0:q<(big?.68:.8)?1:2;
  if(tone===0&&r()<.35)L.xt=0;else if((tone===1||tone===2)&&r()<.3)L.xt=1;
  if(!kk&&(acc%9)<(skill?3:1)){const v=r();L.vis=v<.55?1:v<.85?2:3}
  return L}
/* write a look into the figure's spare bone-texture texels */
function a3LookSet(f,L,tone){const sk=f.sk;if(!sk.boneTexture)sk.computeBoneTexture();const bm=sk.boneMatrices;if(bm.length<252)return;
  const ska=a3SKA(tone),skf=a3SKF(tone),off=(to,fr)=>[(to[0]-fr[0])/A3_AT,-(to[1]-fr[1])/A3_AT];let arm=[0,0],face=[0,0];
  if(L.xt>=0){arm=off(a3XA(L.xt),ska);face=off(a3XF(L.xt),skf)}else if(L.face)face=off(a3FV(tone,L.face),skf);
  const aL=L.sl[0]>=0?off(A3_SLV[L.sl[0]],ska):arm,aR=L.sl[1]>=0?off(A3_SLV[L.sl[1]],ska):arm;
  bm[240]=L.m;bm[244]=aL[0];bm[245]=aL[1];bm[246]=aR[0];bm[247]=aR[1];bm[248]=arm[0];bm[249]=arm[1];bm[250]=face[0];bm[251]=face[1];sk.boneTexture.needsUpdate=true}
/* helmet logo (decal 'G'): the dark variant on a dark shell; one square canvas per team (fitted, aspect kept) on a
   clearcoated decal material; the patches stay hidden until the image arrives, then the canvas and the helmet atlas
   (without its fallback decal) are repainted in place. A failure keeps the fallback decal. */
const a3LogoDark=U=>lum(athHex(U.h))<.45;
/* the logo's visible box [x,y,w,h] in image pixels (transparent padding trimmed, so every logo fills the decal the same) */
function a3LogoBox(img){const W=img.naturalWidth||img.width||1,H=img.naturalHeight||img.height||1,full=[0,0,W,H];
  try{const s=Math.min(1,256/Math.max(W,H)),w=Math.max(1,Math.round(W*s)),h=Math.max(1,Math.round(H*s)),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(img,0,0,w,h);
    const d=g.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>20){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1<x0||y1<y0)return full;return [x0/s,y0/s,Math.min(W,(x1+1)/s)-x0/s,Math.min(H,(y1+1)/s)-y0/s]}catch(e){return full}}
const a3LogoKey=(team,U)=>(typeof teamLogoURL==='function'?teamLogoURL(team,a3LogoDark(U)):'')+(a3LogoDark(U)?'|d':'|l');
function a3LogoLoad(team,U,e,T,hf){const n=256*a3TK(),cv=document.createElement('canvas');cv.width=cv.height=n;const tex=a3Tex(cv);
  e.mhl=new THREE.MeshPhysicalMaterial({map:tex,alphaTest:.5,alphaToCoverage:A3.aa,roughness:hf==='m'?.48:.3,metalness:0,clearcoat:hf==='m'?0:.9,clearcoatRoughness:.06,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  const pr=typeof logoTexImage==='function'?logoTexImage(team,a3LogoDark(U)):Promise.resolve(null);
  pr.then(img=>{if(!img||e.dead||e.cached&&A3.teams.get(team)!==e)return;const g=cv.getContext('2d'),r=a3LogoBox(img),k=n*.94/Math.max(r[2],r[3]);
    g.clearRect(0,0,n,n);try{g.drawImage(img,r[0],r[1],r[2],r[3],(n-r[2]*k)/2,(n-r[3]*k)/2,r[2]*k,r[3]*k)}catch(err){return}tex.needsUpdate=true;
    a3HelmPaint(T.hg,team,U,'GX');e.mh.map.needsUpdate=true;e.lgOK=true;if(e.onLogo)e.onLogo()}).catch(()=>{})}
function a3RefMat(){if(A3.ref)return A3.ref;const [cv,g]=a3Cv(512,512,a3TK()),RG=A3_RG;
  const stripe=(r,w)=>{a3Fill(g,'#f4f4f2',r);g.fillStyle='#121214';for(let x=0;x<r[2];x+=w*2)g.fillRect(r[0]+x,r[1],w,r[3])};
  stripe(RG.JER,8);g.fillStyle='#121214';g.fillRect(0,0,256,10);stripe(RG.SLV,8);g.fillStyle='#121214';g.fillRect(256,56,128,8);
  a3Fill(g,'#141416',RG.SHO);g.fillStyle='#050506';g.fillRect(256,64,256,14);a3Fill(g,'#18181b',RG.PAN);a3Grain(g,RG.PAN,.04,500);a3Fill(g,'#0d0d0f',RG.CLT);a3Fill(g,'#f6f6f4',RG.HTW);a3Fill(g,'#141416',RG.HTB);
  g.fillStyle='rgba(0,0,0,.25)';g.fillRect(384,256,128,6);a3Grain(g,RG.JER,.04,700);a3Skin(g);
  for(let i=0;i<4;i++){const f=a3SKF(i);g.fillStyle='#231a14';g.fillRect(f[0],f[1]+10,14,20);g.fillRect(f[0]+50,f[1]+10,14,20);g.fillStyle='rgba(0,0,0,.0)'}
  A3.ref=new THREE.MeshStandardMaterial({map:a3Tex(cv),roughness:.8,metalness:0});A3.res.add(A3.ref);return A3.ref}

/* ---------- figures ---------- */
function a3An(){return {o:new Float32Array(17),s:new Float32Array(17),kL:-1,kU:-1,bL:1,bU:1,ph:Math.random(),px:0,py:0,f:-1,kf:1,tv:1,sp:0,acc:0,car:0,ball:0,fq:0,kL2:1,kU2:1,kxs:0,back:false,pl:0,
  S:null,Se:null,SR:0,Sg:0,fx:new Float32Array(4),yaw:0,yi:false,ax:0,ay:0,vx0:0,vy0:0,roll:0,fall:0,fy:0,fs:1,look:0,zs:.09,
  tkOn:0,tkRec:null,tkR:0,tkE:0,tkE0:0,tkF:0,tkFs:1,tkTy:'',tkRole:'',tkRl:0,tkSw:false,tkAp:0,tkCar:0,tkK:0,tkL:null,tkX:null,tox:0,toz:0}}
function a3Fig(p,team,o){
  const ref=!!p.ref,pl=p.pl||{},sz=(typeof SIZE!=='undefined'&&SIZE[pl.pos])||null,Bd=(typeof BUILD!=='undefined'&&BUILD[p.role])||[1,1];
  const ht=pl.ht||(sz?sz[0]:73),wt=pl.wt||(sz?sz[2]:205),aw=sz?sz[2]:wt,g=ref?.98:Math.round(Bd[0]*clamp(1+(wt-aw)/aw*.85,.9,1.14)*25)/25,tone=((ref?p.tone:pl.tone)|0)&3;
  const cap=ref&&p.ref==='R',key=ref?'r'+tone+(cap?'w':'b'):'p'+g+'_'+tone;
  let bg=A3.geo.get(key);if(!bg){bg=a3Body(ref?'r':'p',g,tone,cap);A3.geo.set(key,bg)}
  const bones=[];for(let i=0;i<A3_NB;i++)bones.push(new THREE.Bone());const sk=new THREE.Skeleton(bones);sk.update=function(){if(this.boneTexture)this.boneTexture.needsUpdate=true};
  const G=(o&&o.grp)||A3.g,mk=(geo,mat)=>{const m=new THREE.SkinnedMesh(geo,mat);m.bindMode=THREE.DetachedBindMode;m.bind(sk,new THREE.Matrix4());m.castShadow=true;m.receiveShadow=true;m.frustumCulled=true;G.add(m);return m};
  const tm=ref?null:(o&&o.tm)||a3Team(team),body=mk(bg.geo,ref?a3RefMat():tm.mb),bs=new THREE.Sphere(new THREE.Vector3(p.x,1,p.y),1.6*clamp(ht/74,.9,1.12));body.boundingSphere=bs;
  const f={p,ref,team,tm,sk,body,num:null,helm:null,hnum:null,hlogo:null,H:A3_H0*clamp(ht/74,.88,1.12),d:bg.d,a:a3An(),bs,seen:0,n:null};
  if(!ref){const cold=o&&o.cold!=null?o.cold:S.wx==='Snow'||(typeof LG!=='undefined'&&LG&&LG.week>=10&&S.wx&&S.wx!=='Clear'),look=f.look=a3Look(p,pl,cold);a3LookSet(f,look,tone);body.customDepthMaterial=a3DepthMat();
    const nk='n'+g+'_'+p.num;let ng=A3.geo.get(nk);if(ng===undefined){ng=a3Num(bg.d,p.num);A3.geo.set(nk,ng)}
    if(ng){f.num=mk(ng,tm.mn);f.num.castShadow=false;f.num.receiveShadow=true;f.num.boundingSphere=bs}
    const big=p.role==='OL'||p.role==='DL',vis=look.vis,hk='h'+(big?1:0)+vis;let hg=A3.geo.get(hk);if(!hg){hg=a3Helm(big,vis);A3.geo.set(hk,hg)}
    f.helm=new THREE.Mesh(hg,tm.mh);f.helm.matrixAutoUpdate=false;f.helm.castShadow=true;f.helm.receiveShadow=true;G.add(f.helm);
    if(tm.mhl){let g3=A3.geo.get('hlg');if(!g3){g3=a3HLogo();A3.geo.set('hlg',g3)}f.hlogo=new THREE.Mesh(g3,tm.mhl);f.hlogo.matrixAutoUpdate=false;f.hlogo.receiveShadow=true;f.hlogo.visible=false;G.add(f.hlogo)}
    if(tm.mhn){const nk2='hn'+p.num;let g2=A3.geo.get(nk2);if(g2===undefined){g2=a3HNum(p.num);A3.geo.set(nk2,g2)}if(g2){f.hnum=new THREE.Mesh(g2,tm.mhn);f.hnum.matrixAutoUpdate=false;f.hnum.receiveShadow=true;G.add(f.hnum)}}}
  return f}
function a3Drop(f){for(const m of [f.body,f.num,f.helm,f.hnum,f.hlogo])if(m){if(m.parent)m.parent.remove(m)}if(f.sk.boneTexture)f.sk.boneTexture.dispose()}
const A3T=new Float32Array(17),A3O=new Float32Array(17);
function a3Eval(p,a,now,dt){
  const T=A3T;let dd=Math.hypot(p.x-a.px,p.y-a.py);a.px=p.x;a.py=p.y;if(dd>1.6)dd=0;
  const sp=Math.hypot(p.vx||0,p.vy||0),cad=2.3+.27*sp,D=sp>.25?2*sp/cad:1.2;a.ph=(a.ph+dd/D)%1;
  ATH.gu=0;if(p.ref)athPoseRef(p,a,now,T);else{athPose(p,a,now,T);a3Tk(p,a,now,dt,T)}
  const first=a.kL<0,o=a.o,s=a.s,dL=.15,dU=.13;
  if(a.kL2!==a.kL){if(!first)for(const i of ATH_LO)s[i]=o[i];a.kL=a.kL2;a.bL=first?1:0}
  if(a.kU2!==a.kU){if(!first)for(const i of ATH_UP)s[i]=o[i];a.kU=a.kU2;a.bU=first?1:0}
  a.bL=Math.min(1,a.bL+(dt||(first?1:0))/dL);a.bU=Math.min(1,a.bU+(dt||(first?1:0))/dU);const wL=athE(a.bL),wU=athE(a.bU);
  for(const i of ATH_LO)o[i]=wL>=1?T[i]:s[i]+(T[i]-s[i])*wL;
  for(const i of ATH_UP){if(wU>=1){o[i]=T[i];continue}let d=T[i]-s[i];if(i>=10){while(d>Math.PI)d-=A3_TAU;while(d<-Math.PI)d+=A3_TAU}o[i]=s[i]+d*wU}}

/* ---------- synced tackles (05c tkPair → p.tk) ----------
   Paired clips per type and role, keyed in seconds since contact (17-float sagittal poses as in 08d). Each actor falls
   prone or supine along a shared heading F (a.fs/a.fy); the carrier's root is the anchor (a big hit knocks it back along
   F), the tackler's root sits a fixed distance back on his line into the carrier, pile joiners converge on the carrier's
   mid-body in turn and land on top; whoever ends up on top lies on an incline with a little lift. Hands are IK'd onto
   the partner's bones (waist, chest, shins, hips) read back from the partner's skinning matrices, so the pair stays
   aligned whatever the engine's dead-ball drift does. A broken / arm tackle is additive: the carrier staggers and
   recovers inside his run cycle while the tackler's hands slide off the waist and down the thigh. */
const A3TK={
  wrap:{d:[[0,[.02,.41,.7,.2,-.26,.04,.07,.04,.3,0,1.35,.9,1.45,.85,.12,0,0]],[.18,[.04,.42,.78,.25,-.24,.06,.02,.05,.5,.2,1.4,1,1.5,.9,.42,0,0]],[.42,[.03,.44,.55,.25,-.16,.06,-.04,.06,.5,.4,1.55,1.1,1.6,1,.95,.02,0]],[.7,[0,.44,.35,.2,-.2,.12,-.1,.12,.5,.4,1.7,1.2,1.75,1.1,1.22,.04,0]]],
    c:[[0,[0,.46,.15,0,-.1,.04,.12,.05,.2,0,-.2,.7,1.2,.6,.05,0,0]],[.16,[-.02,.44,-.1,-.2,-.14,.06,.14,.06,.3,.2,.8,.5,1.9,.4,.3,0,0]],[.42,[0,.42,-.05,-.1,-.12,.1,.1,.14,.4,.4,1.6,.4,2.4,.3,.9,0,0]],[.7,KP_LIE]]},
  hit:{d:[[0,[.04,.45,.62,.15,-.3,.06,.08,.04,.5,0,1.2,.9,1.3,.8,.25,0,0]],[.12,[.06,.5,.5,.15,-.34,.15,.02,.07,.7,.3,1.5,.5,1.6,.45,.55,.05,0]],[.38,[.02,.48,.35,.2,-.2,.1,-.06,.1,.5,.4,2.1,.3,2.2,.3,1.05,.05,0]],[.62,[0,.46,.25,.2,-.18,.1,-.08,.1,.4,.4,2.4,.4,2.5,.35,1.25,.03,0]]],
    c:[[0,[0,.47,-.1,-.25,-.06,.05,.1,.05,.2,.2,1.1,.5,1.3,.4,.05,0,0]],[.1,[-.04,.47,-.35,-.4,.08,.14,.18,.1,.4,.4,2.2,.3,2.5,.2,.32,.05,0]],[.3,[-.02,.47,-.25,-.25,.12,.18,.2,.14,.5,.5,2.7,.3,2.8,.2,.9,.07,0]],[.52,[0,.5,0,.15,.02,.08,.08,.1,.5,.5,2.7,.4,2.8,.3,1.5,0,0]],[.75,KP_LIE]]},
  dive:{d:[[0,[.06,.4,.9,.3,-.32,.06,0,.04,.6,0,1.6,.4,1.7,.35,.45,0,0]],[.12,[.04,.48,.4,0,-.3,.2,-.2,.14,.8,.6,2.4,.15,2.5,.1,1.1,.12,0]],[.3,[0,.5,.12,-.1,-.16,.1,-.1,.1,.6,.6,2.7,.1,2.8,.1,1.42,.04,0]],[.5,[0,.5,.1,.1,-.06,.06,-.02,.06,.5,.5,2.75,.2,2.8,.15,1.5,0,0]]],
    c:[[0,[0,.46,.3,.1,-.14,.05,.12,.06,.3,0,.9,.6,1.1,.5,.02,0,0]],[.18,[.02,.45,.55,.1,-.2,.12,-.04,.12,.5,.6,1.5,.4,1.8,.3,.45,0,0]],[.4,[0,.46,.4,0,-.12,.1,-.06,.1,.5,.6,2.2,.3,2.4,.2,1.05,0,0]],[.62,[0,.5,.1,.15,-.04,.05,.05,.06,.5,.5,2.6,.4,2.75,.3,1.5,0,0]]]},
  drag:{d:[[0,[.06,.44,.6,.2,-.3,.05,.08,.04,.4,0,1.5,.7,1.55,.65,.12,0,0]],[.25,[.02,.4,.75,.25,-.14,.05,.02,.05,.4,.3,1.45,.8,1.5,.75,.42,0,0]],[.55,[0,.42,.5,.2,-.08,.05,.02,.05,.4,.5,1.9,.5,1.95,.45,1,.02,0]],[.85,[0,.44,.3,.2,-.2,.12,-.1,.12,.4,.4,2.3,.4,2.4,.35,1.25,.03,0]]],
    c:[[0,[0,.45,.35,.1,-.2,.06,.14,.05,.4,0,-.2,.8,1.3,.6,.04,0,0]],[.25,[.02,.42,.6,.15,-.28,.1,.18,.06,.6,.1,1.2,.6,1.7,.4,.3,0,0]],[.52,[0,.42,.6,.1,-.22,.1,.06,.08,.5,.5,2,.4,2.2,.3,.85,0,0]],[.82,[0,.5,.1,.15,-.04,.05,.05,.06,.5,.5,2.6,.4,2.75,.3,1.5,0,0]]]},
  pile:{a:[[0,[.04,.42,.75,.2,-.28,.06,.1,.04,.5,0,1.5,.9,1.6,.85,.3,0,0]],[.2,[.03,.46,.5,.1,-.28,.16,-.1,.1,.7,.5,2.1,.4,2.2,.35,.9,.1,0]],[.45,[0,.48,.3,.1,-.16,.12,-.08,.12,.5,.5,2.3,.6,2.4,.5,1.2,.12,0]]]}};
const A3TKID={wrap:60,hit:62,dive:64,drag:66,pile:68};
/* hands on the partner: [bone a, bone b, x, y, z (b side: -z), weight(e)] in the partner's bind space */
const A3TKH={wrap:[A3_WST,A3_WST,-.05,0,.11,e=>a3S(0,.08,e)],hit:[A3_CHE,A3_CHE,.08,.02,.08,e=>1-.6*a3S(.15,.4,e)],dive:[A3_SHL,A3_SHR,0,-.12,0,e=>a3S(.03,.15,e)],
  drag:[A3_PEL,A3_PEL,.05,.02,.1,e=>a3S(0,.1,e)],pile:[A3_CHE,A3_CHE,-.02,.04,.12,e=>.85*a3S(.1,.35,e)]};
const A3TKG=new Float32Array(17),A3HT=new Float64Array(6);
/* the carrier's fall heading for his record (a strong runner falls forward over a form tackler) */
const a3TkFC=(t,fp)=>t.type==='wrap'?(fp>.35?t.hc:t.dir):t.type==='hit'?t.dir:t.hc;
/* seconds since contact for p's record, -1 when it does not drive the pose (replays: the carrier's restored fall starts the clock) */
/* special-teams tackles (05e) carry no engine record: pair the tackled man and play.tackler here, on the figure (the
   engine state is only read), with this renderer's clock */
function a3TkST(p,a,dt){const pl=play;
  if(!pl||!pl.st||!pl.tackler||S.phase==='replay'||!(p.anim==='tackled'||p===pl.tackler&&p.anim==='tackle'))return a.tkL&&a.tkL.pl===pl?a3TkTick(a.tkL,dt):null;
  let L=a.tkL;if(L&&L.pl===pl)return a3TkTick(L,dt);
  const d=pl.tackler;let c=p===d?null:p;if(!c){let bd=4;for(const o of P){if(o.anim!=='tackled'||o===d)continue;const q=Math.hypot(o.x-d.x,o.y-d.y);if(q<bd){bd=q;c=o}}}if(!c)return null;
  const dx=c.x-d.x,dy=c.y-d.y,dist=Math.hypot(dx,dy)||.01,vc=Math.hypot(c.vx||0,c.vy||0),cs=vc>1?-((c.vx||0)*dx+(c.vy||0)*dy)/(vc*dist):.2,cl=Math.hypot((d.vx||0)-(c.vx||0),(d.vy||0)-(c.vy||0));
  a.tkL=L={with:p===c?d:c,type:cl>10?'hit':cs<-.35?'drag':'wrap',dir:Math.atan2(dy,dx),hc:vc>.5?Math.atan2(c.vy,c.vx):Math.atan2(dy,dx),t:0,role:p===c?'c':'d',k:0,how:'',pl};return L}
const a3TkTick=(L,dt)=>{if(S.phase==='live'||S.phase==='dead')L.t+=dt;return L};
function a3TkE(p,a,dt,tk){const ph=S.phase;if(ph==='live'||ph==='dead')return tk.t;if(ph!=='replay'||tk.type==='brk')return -1;
  const c=tk.role==='c'?p:tk.with;if(c===p){const rp=typeof RP!=='undefined'&&RP?(RP.slow?.4:1)*(RP.auto?.55:1):1;if((p.fallP||0)>.04)a.tkR+=dt*rp;else a.tkR=0;return a.tkR>0?a.tkR:-1}
  const cf=A3.figs.get(c.pl||c);return cf&&cf.a.tkR>0?cf.a.tkR:-1}
function a3Tk(p,a,now,dt,T){
  a.tkOn=0;if(p.ref||S.celebrate===p)return;let tk=p.tk;if(!tk||tk.type==='brk'){const L=a3TkST(p,a,dt);if(L)tk=L}a.tkX=tk;if(!tk)return;const e0=a3TkE(p,a,dt,tk);if(e0<0)return;
  if(tk.role==='a'&&!(play&&play.ended))return;   // a fumble out of the tackle: the play goes on, nobody piles on
  const ty=tk.type,role=tk.role,fp=(play&&play.fp)||0,c=role==='c'?p:tk.with;
  if(a.tkRec!==tk){a.tkRec=tk;a.tkSw=Math.cos(a.yaw)<0;a.tkAp=tk.dir;a.tkCar=role==='c'&&ATH.car===p?(a.car||(p.y>CEN?1:2)):0;
    if(role==='a'&&c.tk){const Fc=a3TkFC(c.tk,fp),px=c.x+Math.cos(Fc)*.95,py=c.y+Math.sin(Fc)*.95;if(Math.hypot(px-p.x,py-p.y)>.3)a.tkAp=Math.atan2(py-p.y,px-p.x)}}
  if(ty==='brk'){if(e0>.6)return;a.tkOn=2;a.tkE=e0;a.tkTy=ty;a.tkRole=role;
    if(role==='c'){const k=Math.sin(Math.PI*clamp(e0/.5,0,1)),fi=a.car===1?10:12,d=tk.with,sd=Math.sign(Math.cos(tk.hc)*(d.y-p.y)-Math.sin(tk.hc)*(d.x-p.x))||1;
      T[1]-=.035*k;T[2]+=.3*k;T[3]+=.12*k;T[fi]+=(1.25-T[fi])*k;T[fi+1]+=(.55-T[fi+1])*k;a.tkRl=-sd*.22*k;a.tkK=k}
    else{a.tkRl=0;if(!(p.fallP>.3)){const k=1-a3S(.25,.55,e0);T[2]=Math.max(T[2],.62*k);T[10]+=(1.45-T[10])*k;T[12]+=(1.5-T[12])*k}}
    return}
  const K=A3TK[ty]&&A3TK[ty][role];if(!K)return;
  const e=e0-(role==='a'?.1+.12*tk.k:0);if(e<0)return;
  athClip(T,K,e,false);
  const ct=c.tk||tk,fwd=ct.type==='wrap'&&fp>.35,F=role==='a'?a.tkAp:role==='c'?a3TkFC(tk,fp):ty==='wrap'?a3TkFC(tk,fp):ty==='drag'?tk.hc:tk.dir;
  const face=role==='c'?tk.hc:role==='d'?tk.dir:a.tkAp,fs=Math.cos(face-F)<-.3?-1:1,top=role==='a'||role==='d'&&ty!=='dive'&&!fwd||role==='c'&&fwd;
  if(role==='a')T[15]+=.04*tk.k*a3S(.1,.45,e);
  if(top&&role==='c'){T[14]=Math.min(T[14],1.25);T[15]+=.05*a3S(.4,.7,e)}
  /* the get-up after the whistle (as 08d athFall): whoever is on top rolls off first, the last man on the pile before the rest */
  let g=0;if(S.phase==='dead'&&ATH.deadAt>0)g=clamp((now-ATH.deadAt-(top?(role==='a'?560-tk.k*90:700):900))/700,0,1);
  if(g>0){athClip(A3TKG,CL_GETUP,g,false);const w=athE(clamp(g*1.6,0,1));for(let j=0;j<17;j++)T[j]+=(A3TKG[j]-T[j])*w}
  if(a.tkCar&&ATH.car===p){a.car=a.tkCar;a.ball=0;const i=a.tkCar===1?12:10;T[i]=-.12;T[i+1]=2}
  a.tkOn=1;a.tkE=e;a.tkE0=e0;a.tkF=F;a.tkFs=fs;a.tkTy=ty;a.tkRole=role;a.tkRl=0;a.kL2=a.kU2=A3TKID[ty]+(role==='c'?1:0)}
/* root offset (world yd) that puts this actor where the paired clip wants him relative to the carrier */
function a3TkRoot(f,p,a){
  const tk=a.tkX,ty=a.tkTy,role=a.tkRole,e=a.tkE,sc=f.H/A3_H0,c=role==='c'?p:tk.with,ct=c.tk||tk,fp=(play&&play.fp)||0;let cx=c.x,cy=c.y,w=1;
  if(ct.type==='hit'){const kb=1.15*a3S(.02,.5,a.tkE0);cx+=Math.cos(ct.dir)*kb;cy+=Math.sin(ct.dir)*kb}
  let tx=cx,tz=cy;
  if(role==='d'){const D=(ty==='wrap'?.62:ty==='hit'?.78:ty==='dive'?1.45:.55)*sc,L=ty==='drag'?tk.hc:tk.dir;tx=cx-Math.cos(L)*D;tz=cy-Math.sin(L)*D;w=a3S(0,ty==='dive'?.25:.12,e)}
  else if(role==='a'){const Fc=a3TkFC(ct,fp),px=cx+Math.cos(Fc)*.95*sc,pz=cy+Math.sin(Fc)*.95*sc,D=1.3*sc;tx=px-Math.cos(a.tkAp)*D;tz=pz-Math.sin(a.tkAp)*D;w=a3S(0,.4,e)}
  let ox=(tx-p.x)*w,oz=(tz-p.y)*w;const m=Math.hypot(ox,oz);if(m>3){ox*=3/m;oz*=3/m}a.tox=ox;a.toz=oz}
/* world point of figure g's bone i at a bind-space offset from its joint → out[k..k+2] */
function a3BW(g,i,x,y,z,out,k){const m=g.sk.boneMatrices,o=i*16,J=g.d.J,bx=J[i*3]+x,by=J[i*3+1]+y,bz=J[i*3+2]+z;
  out[k]=m[o]*bx+m[o+4]*by+m[o+8]*bz+m[o+12];out[k+1]=m[o+1]*bx+m[o+5]*by+m[o+9]*bz+m[o+13];out[k+2]=m[o+2]*bx+m[o+6]*by+m[o+10]*bz+m[o+14]}

/* ---------- 3D solve: sagittal pose → bone matrices (group space) ---------- */
const A3IKB=new Float64Array(12),A3M1=new Float64Array(9),A3F=new Float64Array(A3_NB*12),A3M=new Float64Array(9),A3R=new Float64Array(9),A3K=new Float64Array(9),A3Q=new Float64Array(12);
function a3RYZ(m,yaw,pit){const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit);m[0]=cp*cy;m[1]=-sp;m[2]=-cp*sy;m[3]=sp*cy;m[4]=cp;m[5]=-sp*sy;m[6]=sy;m[7]=0;m[8]=cy}
function a3Bas(m,yx,yy,yz,zx,zy,zz){let l=Math.hypot(yx,yy,yz)||1;yx/=l;yy/=l;yz/=l;const d=zx*yx+zy*yy+zz*yz;zx-=d*yx;zy-=d*yy;zz-=d*yz;l=Math.hypot(zx,zy,zz);if(l<1e-9){zx=0;zy=0;zz=1;l=1}zx/=l;zy/=l;zz/=l;
  m[0]=yy*zz-yz*zy;m[1]=yz*zx-yx*zz;m[2]=yx*zy-yy*zx;m[3]=yx;m[4]=yy;m[5]=yz;m[6]=zx;m[7]=zy;m[8]=zz}
const a3Set=(i,m,x,y,z)=>{const k=i*12;for(let j=0;j<9;j++)A3F[k+j]=m[j];A3F[k+9]=x;A3F[k+10]=y;A3F[k+11]=z};
const a3P=(i,d)=>A3F[i*12+9+d];
/* bone i's local point (x,y,z) relative to its joint → out[k..k+2] (figure-local) */
function a3Pt(i,x,y,z,out,k){const b=i*12;out[k]=A3F[b+9]+A3F[b]*x+A3F[b+3]*y+A3F[b+6]*z;out[k+1]=A3F[b+10]+A3F[b+1]*x+A3F[b+4]*y+A3F[b+7]*z;out[k+2]=A3F[b+11]+A3F[b+2]*x+A3F[b+5]*y+A3F[b+8]*z}
function a3IK(sx,sy,sz,tx,ty,tz,l1,l2,bx,by,bz,out){let dx=tx-sx,dy=ty-sy,dz=tz-sz,d=Math.hypot(dx,dy,dz);const mx=(l1+l2)*.999,mn=Math.abs(l1-l2)+.01;
  if(d<1e-6){dx=0;dy=-1e-6;dz=0;d=1e-6}const dd=clamp(d,mn,mx);dx/=d;dy/=d;dz/=d;const a=(l1*l1+dd*dd-l2*l2)/(2*dd),h=Math.sqrt(Math.max(0,l1*l1-a*a));
  const pd=bx*dx+by*dy+bz*dz;let px=bx-pd*dx,py=by-pd*dy,pz=bz-pd*dz,pl=Math.hypot(px,py,pz);if(pl<1e-6){px=1;py=0;pz=0;pl=1}px/=pl;py/=pl;pz/=pl;
  out[0]=sx+dx*a+px*h;out[1]=sy+dy*a+py*h;out[2]=sz+dz*a+pz*h;out[3]=sx+dx*dd;out[4]=sy+dy*dd;out[5]=sz+dz*dd;out[6]=px;out[7]=py;out[8]=pz;out[9]=dx;out[10]=dy;out[11]=dz}
function a3Near(p,r){const opp=p.side==='o'?DEF:OFF;let bd=r*r,q=null;for(const o of opp){const d2=(o.x-p.x)**2+(o.y-p.y)**2;if(d2<bd){bd=d2;q=o}}return q}
function a3Solve(f,now,dt){
  const p=f.p,a=f.a,ref=f.ref,ph=S.phase,pre=ph==='presnap',H=f.H,d=f.d,SW=d.SW,HW=d.HW,g=d.g,pl=play;
  const vx=p.vx||0,vy=p.vy||0,sp=Math.hypot(vx,vy),face=p.face||1,car=!ref&&ATH.car===p&&!pre;
  if(dt>0){const k=Math.min(1,dt*8);a.ax+=(clamp((vx-a.vx0)/dt,-40,40)-a.ax)*k;a.ay+=(clamp((vy-a.vy0)/dt,-40,40)-a.ay)*k}a.vx0=vx;a.vy0=vy;
  /* fall direction: own momentum plus the tackler's; supine when driven backwards */
  const fe=ref?0:(p.fallP||0);
  if(a.tkOn===1){a.fall=1;a.fs=a.tkFs;a.fy=a.tkFs<0?a3W(a.tkF+Math.PI):a.tkF}
  else if(fe>.05&&!a.fall){a.fall=1;let fx=vx,fy=vy;const q=a3Near(p,2.6);if(q){fx+=(q.vx||0)*.8;fy+=(q.vy||0)*.8}
    const fa=Math.hypot(fx,fy)>.8?Math.atan2(fy,fx):a.yaw,bk=Math.cos(fa-a.yaw)<-.3;a.fs=bk?-1:1;a.fy=bk?a3W(fa+Math.PI):fa}else if(fe<.02&&a.fall&&!(p.anim==='tackled'&&p.animT>0))a.fall=0;
  /* heading */
  let tg=a.yaw,rate=9;
  if(ref){if(p.sig==='fwd'&&now<p.sigEnd)tg=0;else if(sp>1.4)tg=Math.atan2(vy,vx);else tg=Math.atan2(ball.y-p.y,ball.x-p.x);rate=sp>1.4?8:4}
  else if(pre){tg=face>0?0:Math.PI;rate=sp>.6?8:0}
  else if(a.tkOn===1){tg=a.fy;rate=12}
  else if(a.fall){tg=a.fy;rate=7}
  else if(a.fq){let tx=p.x+face*10,ty=p.y;if(ball.state==='air'&&ball.tx!=null){tx=ball.tx;ty=ball.ty}else if(aim&&aim.x!=null){tx=aim.x;ty=aim.y}else if(pl&&pl.intended){tx=pl.intended.x;ty=pl.intended.y}tg=Math.atan2(ty-p.y,tx-p.x);rate=12}
  else if(a.kL2===2&&sp>.5)tg=Math.atan2(-vy,-vx);
  else if(p.engaged){const q=a3Near(p,2.4);if(q)tg=Math.atan2(q.y-p.y,q.x-p.x);rate=6}
  else if(sp>1.6){tg=Math.atan2(vy,vx);rate=sp>6?7:10}
  else if(pl&&!pl.ended&&p.side==='d'){tg=Math.atan2(ball.y-p.y,ball.x-p.x);rate=3}
  if(!a.yi||rate===0){a.yaw=tg;a.yi=true}else if(dt>0)a.yaw=a3W(a.yaw+a3W(tg-a.yaw)*Math.min(1,dt*rate));
  /* spin move: one full turn */
  let yo=0;if(!ref&&pl&&ph!=='replay'){let q=-1;if(car&&pl.spinT>0)q=1-pl.spinT/.45;else if(p.anim==='spin'&&p.animT>0)q=1-p.animT/.45;if(q>=0)yo=athE(clamp(q,0,1))*A3_TAU*(p.y<CEN?1:-1)}
  const yaw=a.yaw+yo;
  /* pose copy (carrier's ball arm on the sideline side: swap arms when the 2D near arm is the wrong one) */
  const o=A3O;for(let i=0;i<17;i++)o[i]=a.o[i];let carry=a.car,bh=a.ball,swp=false;
  if(!ref&&carry&&(a.tkOn===1?a.tkSw:Math.cos(yaw)<0)){swp=true;let t=o[10];o[10]=o[12];o[12]=t;t=o[11];o[11]=o[13];o[13]=t;carry=carry===1?2:1}
  const lie=Math.abs(o[14])>.6,rot=o[14]*(a.fall?a.fs:1);
  /* lean into cuts (lateral acceleration) */
  let rl=0;if(!pre&&!a.fall&&sp>1.5&&!lie){const lat=(vx*a.ay-vy*a.ax)/sp;rl=clamp(Math.atan(lat/10.7)*.85,-.38,.38)*Math.min(1,sp/4)}if(a.tkOn===2)rl+=a.tkRl;if(dt>0)a.roll+=(rl-a.roll)*Math.min(1,dt*10);
  /* head look */
  let lk=0;if(!lie&&!car&&ball){let bx=ball.x,by=ball.y;if(ball.state==='held'&&ATH.car&&ATH.car!==p){bx=ATH.car.x;by=ATH.car.y}if(ref||pre||sp<5||ball.state==='air')lk=clamp(a3W(Math.atan2(by-p.y,bx-p.x)-yaw),-1.15,1.15)*(sp>5?.5:1)}
  if(dt>0)a.look+=(lk-a.look)*Math.min(1,dt*6);else a.look=lk;
  /* ---- local skeleton (height units; x forward, y up, z right) ---- */
  const hx=o[0],hy=o[1],spn=o[2],hd=o[3],twC=lie?0:clamp((o[12]-o[10])*.1,-.45,.45),twH=lie?0:clamp((o[6]-o[4])*.5,-.25,.25)-twC*.25;
  const M=A3M;a3RYZ(M,twH,spn*.62);a3Set(A3_PEL,M,hx,hy,0);
  a3RYZ(M,(twH+twC)*.5,spn*.95);a3Set(A3_WST,M,hx+A3F[3]*.09,hy+A3F[4]*.09,A3F[5]*.09);
  a3RYZ(M,twC,Math.min(1.58,spn*1.22));a3Set(A3_CHE,M,a3P(A3_WST,0)+A3F[A3_WST*12+3]*.1,a3P(A3_WST,1)+A3F[A3_WST*12+4]*.1,a3P(A3_WST,2)+A3F[A3_WST*12+5]*.1);
  const an=hd*.6+spn*.4,Q=A3Q;a3Pt(A3_CHE,0,.105,0,Q,0);a3RYZ(M,twC+a.look*.4,an*.85);a3Set(A3_NCK,M,Q[0],Q[1],Q[2]);
  a3Pt(A3_NCK,0,.07,0,Q,0);a3RYZ(M,twC+a.look,an*.4);a3Set(A3_HED,M,Q[0],Q[1],Q[2]);
  /* legs: stride restored to 3D length along the motion direction relative to the body (shuffles, backpedal) */
  const wl=athE(clamp(sp/1.4,0,1)),kx=sp>.25?Math.max(.3,Math.abs(vx*face)/sp):1,fS=1+((PL_H*(p._bh||1))/(H)/kx-1)*wl*(lie||a.tkOn===1?0:1);
  let phi=0;if(sp>.8&&!lie&&a.tkOn!==1)phi=a3W((a.kL2===2?Math.atan2(-vy,-vx):Math.atan2(vy,vx))-a.yaw);const cph=Math.cos(phi),sph=Math.sin(phi);
  const kl=a.kL2;let zs=.1-.055*wl;if(kl===10||kl===11)zs=.13+.02*(g-1);else if(kl>=12&&kl<=17)zs=kl===15?.075:.112;else if(kl===7)zs=.13;else if(lie)zs=.1;else if(ref)zs=.09-.045*wl;
  if(dt>0)a.zs+=(zs-a.zs)*Math.min(1,dt*8);else a.zs=zs;
  const K=A3K,IK=A3IKB;
  for(let s=-1;s<=1;s+=2){const L=s<0,TH=L?A3_THL:A3_THR,SH=L?A3_SHL:A3_SHR,FT=L?A3_FTL:A3_FTR,fx=o[L?4:6],fy=o[L?5:7],pt=o[L?8:9];
    const dx=(fx-hx)*fS,ax=hx+dx*cph,az=s*a.zs+dx*sph;a3Pt(A3_PEL,0,0,s*HW,Q,0);
    const cb=Math.cos(twH),sb=Math.sin(twH),bx=cb+s*.12*sb,bz=-sb+s*.12*cb;
    a3IK(Q[0],Q[1],Q[2],ax,fy,az,.245,.235,bx,0,bz,IK);
    const hzx=IK[10]*IK[8]-IK[11]*IK[7],hzy=IK[11]*IK[6]-IK[9]*IK[8],hzz=IK[9]*IK[7]-IK[10]*IK[6];
    a3Bas(M,Q[0]-IK[0],Q[1]-IK[1],Q[2]-IK[2],hzx,hzy,hzz);a3Set(TH,M,Q[0],Q[1],Q[2]);
    a3Bas(M,IK[0]-IK[3],IK[1]-IK[4],IK[2]-IK[5],hzx,hzy,hzz);a3Set(SH,M,IK[0],IK[1],IK[2]);
    let Fx=IK[6],Fz=IK[8];const fl=Math.hypot(Fx,Fz);if(fl<.2){Fx=bx;Fz=bz}else{Fx/=fl;Fz/=fl}const toe=s*.1,ct=Math.cos(toe),st=Math.sin(toe),Gx=Fx*ct+Fz*st,Gz=-Fx*st+Fz*ct;
    const cp=Math.cos(pt),spp=Math.sin(pt);a3Bas(M,spp*Gx,cp,spp*Gz,-Gz,0,Gx);a3Set(FT,M,IK[3],IK[4],IK[5])}
  /* arms: 2D FK gives the reach; IK to hand targets with lateral placement, convergence and ball reach */
  const ku=a.kU2,two=bh===1||ku===14||ku===12&&!carry||ku===37||kl===12&&pre,push=ku===16||ku===17;let reach=0,bl=null;
  if(!ref&&ball&&ball.state==='air'&&!ball.pitch&&(ku===14||ku===30)){const R2=Math.hypot(ball.x-p.x,ball.y-p.y,(ball.z||0)-1.3*H/A3_H0);if(R2<2.4){reach=Math.pow(1-R2/2.4,1.5);bl=[ball.x,ball.z||0,ball.y]}}
  /* root: yaw · roll · (offset) · fall/dive pitch, scaled by height */
  const th=-yaw,cy=Math.cos(th),sy=Math.sin(th),ca=Math.cos(a.roll),sa=Math.sin(a.roll),cr=Math.cos(rot),sr=Math.sin(rot),Rr=A3R;
  {const m1=A3M1;m1[0]=cr;m1[1]=-sr*ca;m1[2]=-sr*sa;m1[3]=sr;m1[4]=cr*ca;m1[5]=cr*sa;m1[6]=0;m1[7]=-sa;m1[8]=ca;for(let c=0;c<3;c++){const x=m1[c*3],y=m1[c*3+1],z=m1[c*3+2];Rr[c*3]=x*cy+z*sy;Rr[c*3+1]=y;Rr[c*3+2]=-x*sy+z*cy}}
  if(a.tkOn===1)a3TkRoot(f,p,a);else{a.tox=0;a.toz=0}
  const lift=o[15]+.085*Math.abs(Math.sin(rot)),rxo=o[16],ox=rxo,oy=lift*ca,oz=lift*sa,Tx=p.x+H*(ox*cy+oz*sy)+a.tox,Ty=(p.z||0)+H*oy,Tz=p.y+H*(-ox*sy+oz*cy)+a.toz;
  let blx=0,bly=0,blz=0;if(bl){const wx=(bl[0]-Tx)/H,wy=(bl[1]-Ty)/H,wz=(bl[2]-Tz)/H;blx=Rr[0]*wx+Rr[1]*wy+Rr[2]*wz;bly=Rr[3]*wx+Rr[4]*wy+Rr[5]*wz;blz=Rr[6]*wx+Rr[7]*wy+Rr[8]*wz}
  /* synced tackle: hands onto the partner's bones (local targets in A3HT: left hand 0..2, right 3..5) */
  let hw=0;if(a.tkOn&&a.tkRole!=='c'){const hc=A3TKH[a.tkTy==='brk'?'wrap':a.tkTy],q=a.tkX.with,pf=q&&A3.figs.get(q.pl||q);
    if(hc&&pf&&pf.seen>=A3.fr-1){const e=a.tkE,H6=A3HT;hw=hc[5](e);a3BW(pf,hc[0],hc[2],hc[3],hc[4],H6,0);a3BW(pf,hc[1],hc[2],hc[3],hc[1]===hc[0]?-hc[4]:hc[4],H6,3);
      if(a.tkTy==='brk'){const sl=a3S(.08,.3,e);hw=1-a3S(.2,.42,e);if(sl>0){a3BW(pf,A3_THL,.03,-.08-.1*sl,0,Q,3);a3BW(pf,A3_THR,.03,-.08-.1*sl,0,Q,6);
        const za=Math.hypot(Q[3]-H6[0],Q[5]-H6[2])+Math.hypot(Q[6]-H6[3],Q[8]-H6[5]),zb=Math.hypot(Q[6]-H6[0],Q[8]-H6[2])+Math.hypot(Q[3]-H6[3],Q[5]-H6[5]),i0=za<=zb?3:6,i1=za<=zb?6:3;
        for(let k=0;k<3;k++){H6[k]+=(Q[i0+k]-H6[k])*sl;H6[k+3]+=(Q[i1+k]-H6[k+3])*sl}}}
      for(let k=0;k<6;k+=3){const wx=(H6[k]-Tx)/H,wy=(H6[k+1]-Ty)/H,wz=(H6[k+2]-Tz)/H;H6[k]=Rr[0]*wx+Rr[1]*wy+Rr[2]*wz;H6[k+1]=Rr[3]*wx+Rr[4]*wy+Rr[5]*wz;H6[k+2]=Rr[6]*wx+Rr[7]*wy+Rr[8]*wz}
      if(H6[2]>H6[5])for(let k=0;k<3;k++){const t=H6[k];H6[k]=H6[k+3];H6[k+3]=t}}}
  const wave=ref&&p.sig==='wave'&&now<p.sigEnd,ctw=Math.cos(twC),stw=Math.sin(twC),cel=!ref&&S.celebrate===p&&!lie?S.celebPose:null;
  for(let s=-1;s<=1;s+=2){const L=s<0,UA=L?A3_UAL:A3_UAR,FA=L?A3_FAL:A3_FAR,u=o[L?10:12],e=o[L?11:13];a3Pt(A3_CHE,0,.095,s*SW,Q,0);
    const ex=Math.sin(u)*.172,ey=-Math.cos(u)*.172,fa=u+e,wx0=ex+Math.sin(fa)*.148,wy0=ey-Math.cos(fa)*.148;
    let lat=s*(.032+.03*g),cv=two?.86:push?.4:0;if(carry===(L?2:1))cv=.25;
    let lz=lat+(s*.045-Q[2]-lat)*cv;if(a.tkOn===2&&a.tkRole==='c'&&carry&&(L?carry===1:carry===2))lz+=s*.2*a.tkK;
    let wx=wx0*ctw+lz*stw,wy=wy0,wz=-wx0*stw+lz*ctw;
    /* incomplete pass: both arms straight out at shoulder height, scissoring across in front of the chest, palms down */
    let pbx=null,pby=0,pbz=0;
    if(wave){const q=((now-(p.sigT0||0))/300)%2,w=athE(q<1?q:2-q);wx=.04+.24*w;wy=-.035+(s>0?.035:0)*w;wz=s*(.33-.45*w);pbx=-.2;pby=-.6;pbz=s*.4}
    else if(cel==='up'||cel==='flex'||cel==='point'||cel==='salute'){const R2=s>0;
      if(cel==='up'){wx=.03;wy=.31;wz=s*.1;pbx=.1;pby=0;pbz=s}
      else if(cel==='flex'){const b=Math.sin(now/170)*.012;wx=.03;wy=.12+b;wz=s*.2;pbx=0;pby=-.3;pbz=s}
      else if(cel==='point'&&R2){wx=.2;wy=.22;wz=s*.07;pbx=0;pby=-.4;pbz=s}
      else if(cel==='salute'&&R2){a3Pt(A3_HED,.075,.07,.025,Q,3);wx=Q[3]-Q[0];wy=Q[4]-Q[1];wz=Q[5]-Q[2];pbx=.15;pby=-.1;pbz=1}}
    let tx=Q[0]+wx,ty=Q[1]+wy,tz=Q[2]+wz;
    if(hw>0){const k=L?0:3;tx+=(A3HT[k]-tx)*hw;ty+=(A3HT[k+1]-ty)*hw;tz+=(A3HT[k+2]-tz)*hw}
    if(reach>0){tx+=(blx-tx-.05)*reach;ty+=(bly-ty)*reach;tz+=(blz+s*.045-tz)*reach}
    /* shoulder pivot: a hand above the shoulder lifts the joint up, out and a touch back (the shoulder blade turning) so
       the arm rises from the outer edge of the pad instead of through it; pose limit: a raised hand stays outside the
       shoulder line (no reaching across the pad or the helmet) */
    const rise=clamp((ty-Q[1]+.06)/.18,0,1);if(rise>0){const c=A3_CHE*12,k2=athE(rise)*(ref?.6:1),uu=.036*k2,oo=.03*k2,bb=-.01*k2;
      for(let j=0;j<3;j++)Q[j]+=A3F[c+3+j]*uu+A3F[c+6+j]*s*oo+A3F[c+j]*bb;
      const lo=s*((tx-Q[0])*A3F[c+6]+(ty-Q[1])*A3F[c+7]+(tz-Q[2])*A3F[c+8]),nd=.04*k2;if(lo<nd){const ad=(nd-lo)*s;tx+=A3F[c+6]*ad;ty+=A3F[c+7]*ad;tz+=A3F[c+8]*ad}}
    const pxo=ex-.05,pzo=s*.1;if(pbx==null)a3IK(Q[0],Q[1],Q[2],tx,ty,tz,.172,.148,pxo*ctw+pzo*stw,ey,-pxo*stw+pzo*ctw,IK);else a3IK(Q[0],Q[1],Q[2],tx,ty,tz,.172,.148,pbx,pby,pbz,IK);
    const hzx=IK[7]*IK[11]-IK[8]*IK[10],hzy=IK[8]*IK[9]-IK[6]*IK[11],hzz=IK[6]*IK[10]-IK[7]*IK[9];
    a3Bas(M,Q[0]-IK[0],Q[1]-IK[1],Q[2]-IK[2],hzx,hzy,hzz);a3Set(UA,M,Q[0],Q[1],Q[2]);
    a3Bas(M,IK[0]-IK[3],IK[1]-IK[4],IK[2]-IK[5],hzx,hzy,hzz);a3Set(FA,M,IK[0],IK[1],IK[2])}
  /* write bone matrices: M_i = [H·Rr·R_i | T + H·Rr·(P_i − R_i·J_i)] */
  const bm=f.sk.boneMatrices,J=d.J;
  for(let i=0;i<A3_NB;i++){const k=i*12,o16=i*16;
    for(let c=0;c<3;c++){const x=A3F[k+c*3],y=A3F[k+c*3+1],z=A3F[k+c*3+2];bm[o16+c*4]=H*(Rr[0]*x+Rr[3]*y+Rr[6]*z);bm[o16+c*4+1]=H*(Rr[1]*x+Rr[4]*y+Rr[7]*z);bm[o16+c*4+2]=H*(Rr[2]*x+Rr[5]*y+Rr[8]*z);bm[o16+c*4+3]=0}
    const jx=J[i*3],jy=J[i*3+1],jz=J[i*3+2],lx=A3F[k+9]-(A3F[k]*jx+A3F[k+3]*jy+A3F[k+6]*jz),ly=A3F[k+10]-(A3F[k+1]*jx+A3F[k+4]*jy+A3F[k+7]*jz),lz=A3F[k+11]-(A3F[k+2]*jx+A3F[k+5]*jy+A3F[k+8]*jz);
    bm[o16+12]=Tx+H*(Rr[0]*lx+Rr[3]*ly+Rr[6]*lz);bm[o16+13]=Ty+H*(Rr[1]*lx+Rr[4]*ly+Rr[7]*lz);bm[o16+14]=Tz+H*(Rr[2]*lx+Rr[5]*ly+Rr[8]*lz);bm[o16+15]=1}
  if(f.sk.boneTexture)f.sk.boneTexture.needsUpdate=true;
  if(f.helm){f.helm.matrix.fromArray(bm,A3_HED*16);f.helm.matrixWorldNeedsUpdate=true}
  if(f.hnum){f.hnum.matrix.fromArray(bm,A3_HED*16);f.hnum.matrixWorldNeedsUpdate=true}
  if(f.hlogo){f.hlogo.matrix.fromArray(bm,A3_HED*16);f.hlogo.matrixWorldNeedsUpdate=true}
  const pk=A3_PEL*12;f.bs.center.set(Tx+H*(Rr[0]*A3F[pk+9]+Rr[3]*A3F[pk+10]+Rr[6]*A3F[pk+11]),Ty+H*(Rr[1]*A3F[pk+9]+Rr[4]*A3F[pk+10]+Rr[7]*A3F[pk+11]),Tz+H*(Rr[2]*A3F[pk+9]+Rr[5]*A3F[pk+10]+Rr[8]*A3F[pk+11]));
  /* ball in hand (world): carry arm, both hands, cocked to throw, dive */
  if(car){const toW=(i,x,y,z,out)=>{a3Pt(i,x,y,z,Q,0);out[0]=Tx+H*(Rr[0]*Q[0]+Rr[3]*Q[1]+Rr[6]*Q[2]);out[1]=Ty+H*(Rr[1]*Q[0]+Rr[4]*Q[1]+Rr[7]*Q[2]);out[2]=Tz+H*(Rr[2]*Q[0]+Rr[5]*Q[1]+Rr[8]*Q[2])};
    const B=A3.carH||(A3.carH={p:[0,0,0],q:[0,0,0],t:[0,0,0],m:0});const FAr=A3_FAR,FAl=A3_FAL;B.m=1;
    if(bh===1){toW(FAl,.01,-.155,0,B.p);toW(FAr,.01,-.155,0,B.q);for(let i=0;i<3;i++)B.p[i]=(B.p[i]+B.q[i])/2;toW(A3_CHE,.3,.05,0,B.t)}
    else if(bh===2||bh===3){toW(FAr,.02,-.17,0,B.p);toW(FAr,.02,-.4,0,B.t)}
    else if(carry){const FAc=carry===1?FAr:FAl,sd=carry===1?1:-1;toW(FAc,.03,-.13,-sd*.035,B.p);toW(FAc,.06,-.42,-sd*.05,B.t)}
    else{toW(FAr,.02,-.16,0,B.p);toW(FAr,.02,-.4,0,B.t)}
    for(let i=0;i<3;i++)B.t[i]-=B.p[i]}
}

/* ---------- ball + flag ---------- */
function a3BallMesh(){if(A3.ball)return A3.ball;const [cv,g]=a3Cv(256,128);g.fillStyle='#6f3515';g.fillRect(0,0,256,128);
  const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'rgba(0,0,0,.35)');gr.addColorStop(.2,'rgba(0,0,0,0)');gr.addColorStop(.8,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.35)');g.fillStyle=gr;g.fillRect(0,0,256,128);
  a3Grain(g,[0,0,256,128],.12,3500);g.fillStyle='#3b1a08';for(const u of [0,.25,.5,.75])g.fillRect(u*256-1,0,2,128);
  g.fillStyle='#f2efe8';g.fillRect(64,16,128,9);g.fillRect(64,103,128,9);
  g.fillStyle='#f6f3ec';g.fillRect(124,40,8,48);for(let i=0;i<8;i++)g.fillRect(117,43+i*6,22,3);
  const m=new THREE.Mesh(a3BallGeo(),new THREE.MeshStandardMaterial({map:a3Tex(cv),roughness:.55,metalness:0}));A3.res.add(m.material);m.castShadow=true;m.matrixAutoUpdate=false;A3.g.add(m);A3.ball=m;return m}
let A3BX=null,A3BY=null,A3BZ=null,A3UP=null;
function a3BallFrame(dt){
  if(!A3BX){A3BX=new THREE.Vector3();A3BY=new THREE.Vector3();A3BZ=new THREE.Vector3();A3UP=new THREE.Vector3(0,1,0)}
  const m=a3BallMesh(),b=ball;if(!b||!P.length){m.visible=false;return}m.visible=true;const H=A3.carH;let px,py,pz,ax=1,ay=0,az=0,spin=false;
  if(b.state==='held'&&H&&H.m){px=H.p[0];py=H.p[1];pz=H.p[2];ax=H.t[0];ay=H.t[1];az=H.t[2]}
  else{px=b.x;py=Math.max(.11,b.z||0);pz=b.y;
    if(b.state==='air'){const v=A3.bp;if(v){const dx=px-v[0],dy=py-v[1],dz=pz-v[2],l=Math.hypot(dx,dy,dz);if(l>1e-4){const bv=A3.bv||(A3.bv=[dx/l,dy/l,dz/l]);for(const [i,q] of [[0,dx],[1,dy],[2,dz]])bv[i]+=(q/l-bv[i])*.5}}
      if(A3.bv){ax=A3.bv[0];ay=A3.bv[1];az=A3.bv[2]}spin=true;
      const w=(typeof athWob==='function'&&!b.pitch)?(b._wob===undefined?(b._wob=athWob()):b._wob):0;if(w>0){const t=A3.spin*.07;ay+=Math.sin(t*6)*.5*w;az+=Math.cos(t*6)*.5*w}}
    else{A3.bv=null;ax=1;ay=0;az=0}}
  A3.bp=A3.bp||[0,0,0];A3.bp[0]=px;A3.bp[1]=py;A3.bp[2]=pz;if(spin)A3.spin+=dt*34;
  A3BX.set(ax,ay,az).normalize();A3BZ.crossVectors(A3BX,A3UP);if(A3BZ.lengthSq()<1e-6)A3BZ.set(0,0,1);A3BZ.normalize();A3BY.crossVectors(A3BZ,A3BX);
  const s=spin?A3.spin:0,cs=Math.cos(s),ss=Math.sin(s),yx=A3BY.x*cs+A3BZ.x*ss,yy=A3BY.y*cs+A3BZ.y*ss,yz=A3BY.z*cs+A3BZ.z*ss;A3BZ.set(A3BZ.x*cs-A3BY.x*ss,A3BZ.y*cs-A3BY.y*ss,A3BZ.z*cs-A3BY.z*ss);A3BY.set(yx,yy,yz);
  m.matrix.makeBasis(A3BX,A3BY,A3BZ).setPosition(px,py,pz);m.matrixWorldNeedsUpdate=true}
function a3FlagFrame(){
  const f=(typeof OFFI!=='undefined')?OFFI.flag:null;let m=A3.flag;
  if(!f||f.t<0){if(m)m.visible=false;return}
  if(!m){const mt=new THREE.MeshStandardMaterial({color:0xffd21f,roughness:.8,emissive:0x3a2c00,side:THREE.DoubleSide});A3.res.add(mt);m=A3.flag=new THREE.Mesh(a3FlagGeo(),mt);m.castShadow=true;A3.g.add(m)}
  m.visible=true;const q=clamp(f.t/f.T,0,1),x=f.x0+(f.x1-f.x0)*q,y=f.y0+(f.y1-f.y0)*q,h=1.75*(1-q)+3.2*q*(1-q);m.position.set(x,Math.max(.045,h),y);
  if(q<1)m.rotation.set(q*9+f.rot,f.rot+q*4,q*5);else m.rotation.set(0,f.rot,0)}

/* ---------- public API ---------- */
/* warm-up (08t compiles the scene right after): the ball and the flag exist, so their programs are built before first use */
function ath3dWarm(){if(!A3.g)return;a3BallMesh();if(!A3.flag){const mt=new THREE.MeshStandardMaterial({color:0xffd21f,roughness:.8,emissive:0x3a2c00,side:THREE.DoubleSide});A3.res.add(mt);A3.flag=new THREE.Mesh(a3FlagGeo(),mt);A3.flag.castShadow=true;A3.flag.visible=false;A3.g.add(A3.flag)}}
function ath3dFrame(group,now,dt){
  if(typeof THREE==='undefined'||!group)return;if(A3.g!==group){if(A3.g)ath3dReset();A3.g=group}
  if(now==null)now=performance.now();if(dt==null)dt=A3.now<0?0:(now-A3.now)/1000;A3.now=now;dt=clamp(dt||0,0,.05);if(S.photo||S.paused)dt=0;
  if(S.phase==='dead'&&play&&A3.dp!==play){A3.dp=play;A3.da=now}
  const st=G3.env?G3.env.stage:'day';if(A3.envSt!==st&&typeof g3EnvTex==='function'){A3.envSt=st;const ev=g3EnvTex(st);for(const e of A3.teams.values())if(!e.g3l)e.mh.envMap=ev}   // Realistic helmets keep the live sky (08v-look)
  let car=null;if(play&&ball&&ball.state==='held'){if(S.phase!=='replay')car=play.carrier;else{let bd=1.3;for(const p of P){const dd=Math.abs(p.x-ball.x)+Math.abs(p.y-ball.y);if(dd<bd){bd=dd;car=p}}}}
  /* 08d/08e read ATH.car / ATH.dt / ATH.deadAt: use this renderer's clock while evaluating, then restore */
  const c0=ATH.car,d0=ATH.dt,a0=ATH.deadAt,p0=ATH.deadPlay;ATH.car=car;ATH.dt=dt;if(A3.dp){ATH.deadAt=A3.da;ATH.deadPlay=A3.dp}A3.fr++;if(A3.carH)A3.carH.m=0;
  const run=(p,team)=>{athBody(p);const k=p.pl||p;let f=A3.figs.get(k);
    if(f&&!f.ref&&(f.team!==team||f.tm!==a3Team(team)||f.p.num!==p.num)){a3Drop(f);A3.figs.delete(k);f=null}
    if(!f){f=a3Fig(p,team);A3.figs.set(k,f)}
    if(f.p!==p){f.p=p;f.a.px=p.x;f.a.py=p.y;f.a.kL=-1;f.a.kU=-1;f.a.yi=false;f.a.fall=0}
    if(f.seen!==A3.fr-1&&f.seen!==A3.fr){f.a.px=p.x;f.a.py=p.y;f.a.yi=false}
    f.seen=A3.fr;a3Eval(p,f.a,now,dt);a3Solve(f,now,dt);f.body.visible=true;if(f.num)f.num.visible=true;if(f.helm)f.helm.visible=true;if(f.hnum)f.hnum.visible=true;if(f.hlogo)f.hlogo.visible=!!f.tm.lgOK};
  try{
    if(S.home)for(const p of P)run(p,p.team||(p.side==='o'?offT():defT()));
    if(S.home&&P.length&&typeof offiFrame==='function'&&LG.settings.officials!==false){const L=offiFrame(now);if(L)for(const o of L)run(o,null)}
  }finally{ATH.car=c0;ATH.dt=d0;ATH.deadAt=a0;ATH.deadPlay=p0}
  for(const [k,f] of A3.figs){if(f.seen===A3.fr)continue;f.body.visible=false;if(f.num)f.num.visible=false;if(f.helm)f.helm.visible=false;if(f.hnum)f.hnum.visible=false;if(f.hlogo)f.hlogo.visible=false;if(A3.fr-f.seen>900){a3Drop(f);A3.figs.delete(k)}}
  a3BallFrame(dt);a3FlagFrame();
}
function ath3dReset(){
  for(const f of A3.figs.values())a3Drop(f);A3.figs.clear();
  for(const m of [A3.ball,A3.flag])if(m&&m.parent)m.parent.remove(m);
  for(const r of A3.res)try{r.dispose()}catch(e){}
  A3.res.clear();A3.teams.clear();A3.geo.clear();A3.ref=null;A3.rough=null;A3.dm=null;A3.envSt=null;A3.ball=null;A3.flag=null;A3.bp=null;A3.bv=null;A3.carH=null;A3.now=-1;A3.g=null;A3.dp=null}

/* ---------- studio turntable (uniform editor preview, pregame reveal) ----------
   a small renderer on its own canvas, drawn only when asked (a change, a drag, a short spin): figures share the body /
   helmet geometry cache, carry the gear of a real roster player (a3Look) and wear uncached materials for the set shown
   (a3TmMake); a still hero pose (a3Pose) needs no engine state. a3StudioNew(canvas) → null without WebGL 2. */
const a3M3=(A,B)=>{const o=new Array(9);for(let c=0;c<3;c++)for(let r=0;r<3;r++)o[c*3+r]=A[r]*B[c*3]+A[3+r]*B[c*3+1]+A[6+r]*B[c*3+2];return o};
const a3RX=a=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,c,s,0,-s,c]},a3RZ=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,s,0,-s,c,0,0,0,1]};
const a3V3=(M,v)=>[M[0]*v[0]+M[3]*v[1]+M[6]*v[2],M[1]*v[0]+M[4]*v[1]+M[7]*v[2],M[2]*v[0]+M[5]*v[1]+M[8]*v[2]];
function a3Pose(f,k){k=k||0;const J=f.d.J,bm=f.sk.boneMatrices,H=f.H,I=[1,0,0,0,1,0,0,0,1],jp=i=>[J[i*3],J[i*3+1],J[i*3+2]],R=[],P=[];
  for(const i of [A3_PEL,A3_WST,A3_CHE,A3_NCK,A3_HED]){R[i]=I;P[i]=jp(i)}
  const ch=(a,b,Rb)=>{const pa=jp(a),d=jp(b).map((x,j)=>x-pa[j]),q=a3V3(R[a],d);P[b]=P[a].map((x,j)=>x+q[j]);R[b]=Rb};
  for(const s of [-1,1]){const UA=s<0?A3_UAL:A3_UAR,FA=s<0?A3_FAL:A3_FAR,TH=s<0?A3_THL:A3_THR,SH=s<0?A3_SHL:A3_SHR,FT=s<0?A3_FTL:A3_FTR;
    R[UA]=a3M3(a3RX(-s*(.2+.05*k)),a3RZ(.06));P[UA]=jp(UA);ch(UA,FA,a3M3(R[UA],a3RZ(.32+.1*k)));
    R[TH]=a3RX(-s*.07);P[TH]=jp(TH);ch(TH,SH,R[TH]);ch(SH,FT,I)}
  for(let i=0;i<A3_NB;i++){const o=i*16,M=R[i],RJ=a3V3(M,jp(i));
    for(let c=0;c<3;c++){for(let r=0;r<3;r++)bm[o+c*4+r]=H*M[c*3+r];bm[o+c*4+3]=0}
    for(let r=0;r<3;r++)bm[o+12+r]=H*(P[i][r]-RJ[r]);bm[o+15]=1}
  if(f.sk.boneTexture)f.sk.boneTexture.needsUpdate=true;
  for(const m of [f.helm,f.hnum,f.hlogo])if(m){m.matrix.fromArray(bm,A3_HED*16);m.matrixWorldNeedsUpdate=true}
  if(f.hlogo)f.hlogo.visible=!!f.tm.lgOK}
function a3StudioEnv(R){try{const sc=new THREE.Scene(),g=new THREE.SphereGeometry(20,32,16),n=g.attributes.position.count,col=new Float32Array(n*3),c=new THREE.Color(),hi=new THREE.Color('#aab3c2');
    for(let i=0;i<n;i++){const y=g.attributes.position.getY(i)/20;c.set(y>.1?'#5b6372':'#23262d').lerp(hi,Math.max(0,y)*.8);col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}
    g.setAttribute('color',new THREE.BufferAttribute(col,3));sc.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
    const bm=new THREE.MeshBasicMaterial({color:new THREE.Color(9,9,8.6)}),bx=new THREE.BoxGeometry(8,3,.5);for(const [x,y,z] of [[10,9,6],[-12,7,-4],[0,14,-10]]){const b=new THREE.Mesh(bx,bm);b.position.set(x,y,z);b.lookAt(0,0,0);sc.add(b)}
    const pm=new THREE.PMREMGenerator(R),t=pm.fromScene(sc,.03).texture;pm.dispose();g.dispose();bx.dispose();bm.dispose();return t}catch(e){return null}}
function a3StudioNew(cv){
  if(typeof THREE==='undefined'||!cv)return null;let R=null;
  try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:true});if(!R.capabilities.isWebGL2)throw new Error('no WebGL 2')}catch(e){try{if(R)R.dispose()}catch(_){}return null}
  R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.setClearColor(0,0);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(22,1,.5,80),env=a3StudioEnv(R);
  sc.add(new THREE.HemisphereLight('#dfe8ff','#3a3530',1.25));
  const key=new THREE.DirectionalLight('#fff1dc',2.5);key.position.set(5,8,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:30});key.shadow.bias=-.0005;key.shadow.normalBias=.02;sc.add(key);
  const rim=new THREE.DirectionalLight('#a9c6ff',1.7);rim.position.set(-6,5,-7);sc.add(rim);
  const fl=new THREE.Mesh(new THREE.CircleGeometry(9,48),new THREE.ShadowMaterial({opacity:.42}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;sc.add(fl);
  const st={R,sc,cam,env,slots:[],w:0,h:0,
    /* figure i: team + resolved set U + roster player pl (gear seed, build, number) at x */
    set(i,team,U,pl,x,o){if(st.slots[i])st.drop(i);const grp=new THREE.Group();grp.position.x=x||0;sc.add(grp);
      const tm=a3TmMake(team,U,a3HDec(team,U),'',env);tm.onLogo=()=>{const sl=st.slots[i],f=sl&&sl.f;if(f&&f.hlogo)f.hlogo.visible=true;if(st.onLogo)st.onLogo()};
      const ps=pl&&pl.pos,role=(o&&o.role)||(ps==='OT'||ps==='OG'||ps==='C'||ps==='OL'?'OL':ps==='DT'||ps==='DE'||ps==='DL'?'DL':ps)||'QB',p={x:0,y:0,num:pl&&pl.num!=null?pl.num:(o&&o.num)||7,side:'o',team,role,pl:Object.assign({pos:role,ht:74,wt:215,tone:1,id:1},pl||{})};
      let f=null;try{f=a3Fig(p,team,{tm,grp,cold:o&&o.cold})}catch(e){console.warn('studio figure',e)}if(f)a3Pose(f,o&&o.k);st.slots[i]={grp,tm,f};return f},
    drop(i){const sl=st.slots[i];if(!sl)return;if(sl.f)a3Drop(sl.f);sc.remove(sl.grp);a3TmFree(sl.tm);st.slots[i]=null},
    size(w,h){if(w===st.w&&h===st.h)return;st.w=w;st.h=h;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()},
    /* yaw per slot (0 = facing the camera), camera framing [x, y, z, look-at y] */
    draw(yaws,fr,split){const F=fr||[0,1.08,6.3,1.02],w=st.w,h=st.h;for(let i=0;i<st.slots.length;i++){const sl=st.slots[i];if(sl)sl.grp.rotation.y=-Math.PI/2+(yaws&&yaws[i]||0)}
      const view=(x,vw,P,L)=>{R.setViewport(x,0,vw,h);R.setScissor(x,0,vw,h);cam.aspect=vw/h;cam.updateProjectionMatrix();cam.position.set(P[0],P[1],P[2]);cam.lookAt(L[0],L[1],L[2]);R.render(sc,cam)};
      if(!split){R.setScissorTest(false);view(0,w,F,[F[0]*.6,F[3],0]);return}
      /* split: the full figure, and the helmet in profile (left side, a touch toward the front) */
      const wl=Math.round(w*.58),sl=st.slots[0];R.setScissorTest(true);view(0,wl,[0,1.08,6.4],[0,1.02,0]);
      if(sl&&sl.f){const y0=sl.grp.rotation.y,hy=sl.f.H*.935;sl.grp.rotation.y=Math.PI*.9;const dd=Math.max(1.3,.29/(.194*(w-wl)/h));view(wl,w-wl,[.12*dd,hy+.05*dd,dd],[0,hy-.01,0]);sl.grp.rotation.y=y0}
      R.setScissorTest(false)},
    free(){for(let i=0;i<st.slots.length;i++)st.drop(i);st.slots.length=0;if(env)env.dispose();fl.geometry.dispose();fl.material.dispose();try{R.dispose();R.forceContextLoss()}catch(e){}}};
  return st}
