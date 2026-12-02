/* Step 7B: offensive pre-snap (10e). Every motion type moves the right man and his route starts from his spot at the
   snap; the man defender travels while zone defenders bump; a shift must set for a second (illegal shift otherwise);
   audible slots edit, persist and reload; the kill call; every new hot route runs its shape; max protect keeps the TE
   and RB in; the RB chip and block-and-release; a jet sweep timed off jet motion; the CPU offense motions by scheme.
   NODE_PATH=$(npm root -g) node tools/qa/presnap.js [web/index.html] [TEAM]
   Exit code 1 on any failed check or page error; the failures are listed on the ERRORS line. */
const Q=require('./_boot');
(async()=>{const b=await Q.launch(),errs=[],fails=[],ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails.push(m)};
const p=await Q.newPage(b,844,390,errs);
await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);
await Q.startDynasty(p,process.argv[3]||'UGA');
await p.evaluate(()=>{LG.settings.defMode='play';LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.penalties='off';LG.settings.playbook='full'});
await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(600);
await p.waitForFunction(()=>typeof S!=='undefined'&&S.home&&S.phase!=='hub',null,{timeout:20000});
/* the page's own loop stays paused: every frame below is stepped by hand */
await p.evaluate(()=>{S.paused=true;for(const s of ['#opt','#card','#studio'])if(document.querySelector(s))document.querySelector(s).hidden=true;
  window.__P={
    off(los,name){S.paused=true;play=null;S.phase='wait';S.q=1;S.clock=S.qlen;S.score=[0,0];S.conv=false;startDrive(los||40);if(name)pickPlay(playByName(name));formSnap();return S.phase},
    tick(n,dt){dt=dt||1/60;for(let i=0;i<n;i++){if(S.phase!=='presnap')break;if(!uOff()&&aiSnapT>0){aiSnapT-=dt;if(aiSnapT<=0){aiSnapT=0;startPlay(S.aiPlay);break}}formTick(dt);motionTick(dt)}},
    sim(sec){const n=Math.round(sec*120);for(let i=0;i<n&&play;i++){if(S.phase==='live'||S.phase==='dead')simulate(1/120);if(S.phase==='dead')break}},
    pos(){const o={};for(const p of P)o[p.side+p.key]=[+p.x.toFixed(3),+p.y.toFixed(3)];return o}};
});
/* ---------- 1. motion: each type moves the right man; his route starts from his spot at the snap ---------- */
for(const k of ['jet','orbit','across','ret']){
  const r=await p.evaluate(k=>{__P.off(40,'Mesh');const h=KP.H,b=S.ballY,x0=h.x,y0=h.y,before=__P.pos(),s=Math.sign(y0-b);
    if(!moStart(h,k))return {err:'moStart refused'};
    let minX=x0,cross=false,maxD=0,n=0,snapAt=null;
    for(;n<600;n++){__P.tick(1);minX=Math.min(minX,h.x);if(Math.sign(h.y-b)===-s&&Math.abs(h.y-b)>.5)cross=true;maxD=Math.max(maxD,hyp(h.x-x0,h.y-y0));
      if(k==='jet'&&snapAt==null&&jetEta(h)>0&&jetEta(h)<.35){snapAt=n;break}
      if(k!=='jet'&&S.motion.done)break}
    const after=__P.pos();let others=0;for(const key in before)if(key!=='oH'&&(Math.abs(before[key][0]-after[key][0])>.01||Math.abs(before[key][1]-after[key][1])>.01)&&key[0]==='o')others++;
    const res={k,x0:+x0.toFixed(2),y0:+y0.toFixed(2),x:+h.x.toFixed(2),y:+h.y.toFixed(2),qx:+Q.x.toFixed(2),b:+b.toFixed(2),minX:+minX.toFixed(2),cross,maxD:+maxD.toFixed(2),frames:n,others,done:S.motion.done,rname:h.rname};
    /* snap: the route is rebuilt from where he is */
    const sx=h.x,sy=h.y;startPlay(S.pc);res.phase=S.phase;res.rp0=h.rpath?[+(h.rpath[0][0]-sx).toFixed(3),+(h.rpath[0][1]-sy).toFixed(3)]:null;
    const w=ROUTES[h.rname].w[0],side=Math.abs(sy-b)>1.5?Math.sign(sy-b):(Math.sign(h.vy)||1);res.w0=h.route?[+(h.route[0][0]-(sx+w[0])).toFixed(3),+(h.route[0][1]-clamp(sy+w[1]*-side,1,FW-1)).toFixed(3)]:null;
    res.moSnap=S.moSnap&&{moving:S.moSnap.moving,tm:S.moSnap.tm};return res},k);
  console.log('  motion',JSON.stringify(r));
  ok(!r.err&&r.others===0,`${k}: only the H moves (${r.others} others moved)`);
  if(k==='jet')ok(r.snapAt!==null&&Math.abs(r.y-r.b)<4&&r.moSnap&&r.moSnap.moving,`jet: full speed toward the ball, snapped in the window (${r.y} vs ball ${r.b})`);
  if(k==='orbit')ok(r.minX<r.qx-1&&r.cross,`orbit: loops behind the QB (min x ${r.minX} < QB ${r.qx}) to the other side`);
  if(k==='across')ok(r.cross&&r.done,`across: ends on the other side (${r.y0} → ${r.y}, ball ${r.b})`);
  if(k==='ret')ok(r.done&&r.maxD>3.5&&Math.abs(r.y-r.y0)<.4,`return: out ${r.maxD} yd and back to his spot`);
  ok(r.phase==='live'&&r.rp0&&Math.abs(r.rp0[0])<.01&&Math.abs(r.rp0[1])<.01&&r.w0&&Math.abs(r.w0[0])<.01&&Math.abs(r.w0[1])<.01,`${k}: route rebuilt from his spot at the snap (${JSON.stringify(r.rp0)} ${JSON.stringify(r.w0)})`);
}
/* ---------- 2. tells: his man travels with him; zone defenders bump and rotate ---------- */
for(const cov of ['man','cover3']){
  const r=await p.evaluate(cov=>{__P.off(40);S.covLock=cov;pickPlay(playByName('Mesh'));formSnap();const h=KP.H,y0=h.y,d0=DEF.map(d=>d.y);
    const md=DEF.find(d=>d.cov&&d.cov.type==='man'&&d.cov.tgt===h),md0=md?md.y:null;moStart(h,'across');__P.tick(150);
    const mv=DEF.map((d,i)=>d.y-d0[i]),dir=Math.sign(h.y-y0);
    return {cov:S.cov,hy:+(h.y-y0).toFixed(2),man:md?+(md.y-md0).toFixed(2):null,gap:md?+Math.abs(md.y-h.y).toFixed(2):null,bumped:mv.filter(v=>v*dir>.5).length,maxOther:+Math.max(...mv.map((v,i)=>DEF[i]===md?0:Math.abs(v))).toFixed(2),read:S.moRead}},cov);
  console.log('  tell',JSON.stringify(r));
  if(cov==='man')ok(r.man!=null&&Math.abs(r.man)>Math.abs(r.hy)*.7&&r.gap<2,`man: his defender travels with him (${r.man} vs ${r.hy}, ${r.gap} yd apart) · read ${r.read&&r.read.truth}`);
  else ok(r.man==null&&r.bumped>=3&&r.maxOther<Math.abs(r.hy)*.75,`zone: ${r.bumped} defenders bump toward the motion, none travels with him (max ${r.maxOther} vs ${r.hy}) · read ${r.read&&r.read.truth}`);
}
/* ---------- 3. shifts: must set for a second; snapping early is an illegal shift ---------- */
{const r=await p.evaluate(()=>{LG.settings.penalties='normal';__P.off(40,'Mesh');const fs=shiftForms(S.pc),los=S.los,h0=[KP.H.x,KP.H.y];
  if(!moShift('Gun Trips'))return {err:'moShift refused',fs};__P.tick(20);const early={setAt:S.shift.setAt};startPlay(S.pc);
  return {fs,los0:los,los:S.los,phase:S.phase,early,form:S.pc&&S.pc.form}});
  console.log('  shift early',JSON.stringify(r));
  ok(!r.err&&r.fs.includes('Gun Trips')&&r.phase==='wait'&&r.los<r.los0,`shift snapped before it set: illegal shift (${r.los0} → ${r.los})`);
  let legal=null;for(let t=0;t<4&&!(legal&&legal.phase==='live');t++){await p.waitForTimeout(900);
    legal=await p.evaluate(()=>{__P.off(40,'Mesh');moShift('Gun Trips');let n=0;for(;n<400&&S.shift&&S.shift.setAt==null;n++)__P.tick(1);const setT=n/60;__P.tick(66);
      const sp=FORMS['Gun Trips'].H,hx=KP.H.x-S.los,hy=(KP.H.y-S.ballY)*S.flip,ok1=S.shift&&S.shift.ok;startPlay(S.pc);return {setT:+setT.toFixed(2),ok:ok1,phase:S.phase,form:S.pc.form,h:[+hx.toFixed(2),+hy.toFixed(2)],want:sp}})}
  console.log('  shift legal',JSON.stringify(legal));
  ok(legal.ok&&legal.phase==='live'&&legal.setT>.6&&Math.abs(legal.h[0]-legal.want[0])<.05&&Math.abs(legal.h[1]-legal.want[1])<.05,`shift to Gun Trips: re-aligned in ${legal.setT}s, set a second, snapped clean`);
  await p.evaluate(()=>{LG.settings.penalties='off'})}
/* ---------- 4. the kill call from the call sheet ---------- */
{const r=await p.evaluate(()=>{__P.off(40);renderCall();const k=document.querySelector('#callRow .cs-q.kill');if(!k)return {err:'no kill chip'};k.click();
  const cards=[...document.querySelectorAll('#callRow .pcard[data-pid]')];cards[0].click();const a=S.killA&&S.killA.name,still=!document.querySelector('#call').hidden;
  document.querySelectorAll('#callRow .pcard[data-pid]')[2].click();const pc=S.pc&&S.pc.name,kill=S.kill&&S.kill.name,btn=!document.querySelector('#snapKill').hidden;
  document.querySelector('#snapKill').click();return {a,still,pc,kill,btn,after:S.pc.name,back:S.kill&&S.kill.name}});
  console.log('  kill',JSON.stringify(r));
  ok(!r.err&&r.still&&r.pc===r.a&&r.kill&&r.btn&&r.after===r.kill&&r.back===r.a,`kill call: ${r.a} with ${r.kill} · one tap at the line switches`)}
/* ---------- 5. hot routes: every new one runs its shape ---------- */
const HR=[['fade','X'],['wheel','R'],['seam','H'],['whip','H'],['qout','X'],['stick','Z'],['smart','X'],['option','H','cover3'],['option','H','man'],['brel','Y'],['brel','R'],['chip','R']];
for(const [k,key,cov] of HR){
  const r=await p.evaluate(([k,key,cov])=>{__P.off(40);S.firstDownX=S.los+10;S.covLock=cov||'cover3';pickPlay(playByName('Mesh'));formSnap();const m=KP[key],x0=m.x,y0=m.y,io=Math.sign(CEN-y0)||1;
    showHot(m);const btn=document.querySelector(`#hotBar [data-r="${k}"]`);if(!btn)return {err:'no button'};btn.click();
    const pre={blocker:m.blocker,rpath:!!m.rpath,rname:m.rname};startPlay(S.pc);const tr=[];let rel=null,blk0=null;
    for(let i=0;i<300&&play&&S.phase==='live';i++){simulate(1/120);if(i%12===0)tr.push([+(m.x-x0).toFixed(2),+((m.y-y0)*io).toFixed(2)]);if(i===60)blk0=m.blocker;if(rel==null&&!m.blocker&&pre.blocker)rel=+play.t.toFixed(2)}
    return {k,key,pre,blk0,rel,optK:m.optK||null,chipped:!!m.chipped,tr,end:tr[tr.length-1],cov:S.cov,smartW:ROUTES.smart.w}},[k,key,cov]);
  if(r.err){ok(false,`${k}: ${r.err}`);continue}
  const T=r.tr,end=r.end,maxIn=Math.max(...T.map(t=>t[1])),minIn=Math.min(...T.map(t=>t[1])),maxX=Math.max(...T.map(t=>t[0]));
  const at=x=>T.find(t=>t[0]>=x)||end,desc=`${k}/${key}${r.cov?' vs '+r.cov:''}: end ${JSON.stringify(end)} in [${minIn},${maxIn}] deep ${maxX}`;
  let c=false;
  switch(k){
    case 'fade':c=maxX>12&&end[1]<-1;break;                                   // vertical, fading toward the sideline
    case 'wheel':c=at(3)[1]<-3&&maxX>7;break;                                   // out to the flat first, then up the sideline
    case 'seam':c=maxX>12&&Math.abs(end[1])<3;break;                         // straight up
    case 'whip':c=maxIn>1.5&&end[1]<maxIn-3&&maxX<9;break;                   // in, then whips back out
    case 'qout':{const o=T.find(t=>t[1]<-3);c=!!o&&o[0]>3.5&&o[0]<7.5;break}  // five yards, then out (the break comes at five)
    case 'stick':{const d=Math.max(...T.slice(0,15).map(t=>t[0]));c=d>4.5&&d<7.5;break}   // up to six and sits (first 1.5 s)
    case 'smart':c=r.smartW[0][0]===11&&maxX>9&&maxX<13.5;break;              // settles just past the sticks (10 to go)
    case 'option':c=r.cov==='man'?r.optK==='break'&&Math.abs(end[1])>2.5:r.optK==='sit'&&Math.max(...T.slice(0,15).map(t=>t[0]))<8;break;
    case 'brel':c=r.pre.blocker&&r.pre.rpath&&r.blk0===true&&r.rel!=null&&r.rel>.8;break;   // blocks, then releases
    case 'chip':c=r.pre.blocker&&r.rel!=null&&(r.chipped||r.rel>.8);break;
  }
  console.log('  hot',desc,`rel ${r.rel} optK ${r.optK} chipped ${r.chipped}`);ok(c,`hot route ${desc}`);
}
/* ---------- 6. protections: max protect keeps the TE and RB in; the hot read vs a blitz ---------- */
{const r=await p.evaluate(()=>{__P.off(40,'Mesh');S.prot.max=1;startPlay(S.pc);__P.sim(1);const ins=OFF.filter(p=>p.role==='TE'||p.role==='RB');
  return {ins:ins.map(p=>({k:p.key,blk:p.blocker,route:!!p.route,dx:+(p.x-S.los).toFixed(2)}))}});
  console.log('  max',JSON.stringify(r));ok(r.ins.length>=2&&r.ins.every(x=>x.blk&&!x.route&&x.dx<2),'max protect: the TE and RB stay in to block')}
{const r=await p.evaluate(()=>{__P.off(40);S.covLock='blitz';pickPlay(playByName('Four Verticals'));formSnap();S.prot.hot='auto';startPlay(S.pc);const h=play.hotR;
  return {cov:S.cov,n:play.blitzN,hot:h&&h.key,route:h&&h.rname}});
  console.log('  hot read',JSON.stringify(r));ok(r.n>0&&r.hot&&['slant','stick','check','flat','hitch','qout','whip'].includes(r.route),`hot read vs ${r.cov}: ${r.n} more rushers than blockers, #${r.hot} converts to ${r.route}`)}
/* ---------- 7. a jet sweep timed off jet motion (SNAP sends him, the QB times it) ---------- */
{const r=await p.evaluate(()=>{__P.off(40,'Jet Sweep');document.querySelector('#snapGo').click();const auto=S.moAuto,mo=!!S.motion;__P.tick(400);const live=S.phase==='live',h=KP.H;
  let handed=false;for(let i=0;i<240&&play&&S.phase==='live';i++){simulate(1/120);if(play.handed&&play.carrier===h){handed=true;break}}
  return {auto,mo,live,ms:S.moSnap&&{moving:S.moSnap.moving,tm:S.moSnap.tm},handed,t:play&&+play.t.toFixed(2)}});
  console.log('  jet sweep',JSON.stringify(r));ok(r.auto&&r.mo&&r.live&&r.ms&&r.ms.moving&&r.ms.tm==='on time'&&r.handed&&r.t<.8,`jet sweep: handed to the jet man on the move (${r.ms&&r.ms.tm}, ${r.t}s)`)}
/* ---------- 8. the CPU offense motions and shifts by scheme ---------- */
{const r=await p.evaluate(()=>{const out={};for(const sc of ['Spread','Air Raid','Pro','Power']){S.away.scheme=sc;const o=out[sc]={plans:0,motions:0,shifts:0,moved:0,snaps:0};
    for(let i=0;i<40;i++){S.paused=true;play=null;S.phase='wait';S.q=1;S.clock=S.qlen;S.score=[0,0];startDefDrive(55);if(S.phase!=='presnap')continue;
      const plan=S.cpuMo;if(plan)o.plans++;const dc=document.querySelector('#call [data-dc="auto"]')||document.querySelector('#call [data-dc]:not([data-dc="sim"])');if(dc)dc.click();
      const P0=OFF.map(p=>[p.x,p.y]);__P.tick(30);if(S.motion)o.motions++;if(S.shift)o.shifts++;if(OFF.some((p,j)=>hyp(p.x-P0[j][0],p.y-P0[j][1])>1))o.moved++;
      if(i<4){__P.tick(500);if(S.phase==='live')o.snaps++}}}
  S.away.scheme=null;return out});
  console.log('  cpu',JSON.stringify(r));const all=Object.values(r);
  ok(all.every(o=>o.plans>0&&o.moved>0)&&all.reduce((a,o)=>a+o.motions,0)>8&&all.reduce((a,o)=>a+o.shifts,0)>0,`CPU offense in motion: ${Object.entries(r).map(([k,o])=>`${k} ${o.motions}m/${o.shifts}s of 40`).join(', ')}`);
  ok(all.every(o=>o.snaps>0),'CPU offense: snaps after its motion');
  /* the plan by scheme, 400 draws each on one pass play: Spread / Air Raid jet it, Pro shifts most, Power stays put most */
  const d=await p.evaluate(()=>{S.paused=true;play=null;S.phase='wait';startDefDrive(55);const pc=playByName('Mesh'),out={};
    for(const sc of ['Spread','Air Raid','Pro','Power']){S.away.scheme=sc;S.aiPlay=pc;const o=out[sc]={jet:0,mo:0,sh:0};for(let i=0;i<400;i++){cpuMoPlan();const c=S.cpuMo;if(!c)continue;if(c.sh)o.sh++;else{o.mo++;if(c.k==='jet')o.jet++}}}
    S.away.scheme=null;S.cpuMo=null;return out});
  console.log('  cpu plan',JSON.stringify(d));
  ok(d.Spread.jet>40&&d['Air Raid'].jet>40&&d.Pro.jet===0&&d.Power.jet===0&&d.Pro.sh>d.Spread.sh*2&&d.Spread.mo>d.Power.mo*1.5,`CPU motion by scheme: jets ${d.Spread.jet}/${d['Air Raid'].jet} (Spread/Air Raid), shifts Pro ${d.Pro.sh} vs Spread ${d.Spread.sh}, motion Spread ${d.Spread.mo} vs Power ${d.Power.mo} of 400`)}
/* ---------- 9. audible slots: edit in the Adjust menu, persist, reload ---------- */
{const r=await p.evaluate(()=>{__P.off(40,'Mesh');document.querySelector('#snapAdj').click();const m=document.querySelector('#adjMenu'),vis=!m.hidden,read=m.querySelector('.adj-read')&&[...m.querySelectorAll('.adj-read span')].map(e=>e.textContent).join(' · ');
  m.querySelector('[data-v="aud"]').click();m.querySelector('[data-slot="1"]').click();const st=[...m.querySelectorAll('[data-ap]')].find(b=>b.querySelector('b').textContent==='Stick');st.click();
  m.querySelector('[data-v]').click();const slot1=[...m.querySelectorAll('.adj-aud button b')].map(b=>b.textContent);adjClose();saveNow(true);
  return {vis,read,aud:LG.aud,slot1}});
  console.log('  audibles',JSON.stringify(r));ok(r.vis&&/in the box/.test(r.read)&&/high/.test(r.read),`Adjust menu header: "${r.read}"`);
  ok(r.aud&&r.aud['11']&&r.aud['11'][1]==='Stick'&&r.slot1[1]==='Stick','audible slot 2 set to Stick (LG.aud)');
  await p.reload();await p.waitForSelector('#slotGo-1',{timeout:20000});
  const l=await p.evaluate(()=>{const L=Saves.load(1);return L&&L.aud});console.log('  reload',JSON.stringify(l));ok(l&&l['11']&&l['11'][1]==='Stick','audible slots persist across a reload')}
console.log('ERRORS',errs.length||fails.length?[...fails.map(f=>'FAIL '+f),...errs].slice(0,20):'none');await b.close();process.exit(errs.length||fails.length?1:0)})();
