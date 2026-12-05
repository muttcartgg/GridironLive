/* Defensive play-calling (step 7C): pressure packages rush the right count, a disguise shows one shell pre-snap and
   the other after the snap, manual jobs are followed (man on a tapped receiver, a zone drop, a spy), the coordinator's
   picks carry reasons, the tendencies strip reflects S.aHist, the CPU QB audibles vs a shown blitz at a measurable
   rate, and the balance numbers (points, sack rate, INT rate, yards per play over fully simmed engine games).
   NODE_PATH=$(npm root -g) node tools/qa/defcalls.js [web/index.html] [--games N] [--base other.html] [--balance-only]
   --games N: simmed games per build for the balance numbers (default 3) · --base: also sim that build and print the
   change. Exits 1 on any failed check (listed on the ERRORS line).                                              */
const Q=require('./_boot'),{DRIVER}=require('./threed.js');
const args=process.argv.slice(2),opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null};
const BUILD=args[0]&&!args[0].startsWith('--')?args[0]:null,GAMES=+(opt('--games')||3),BASE=opt('--base');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function boot(b,errs,build){const p=await Q.newPage(b,844,390,errs);await p.goto(Q.pageURL(build));await p.waitForTimeout(400);await Q.startDynasty(p,'UGA');return p}

async function functional(b,errs,bad,log){
  const p=await boot(b,errs,BUILD);
  await p.evaluate(()=>{Object.assign(LG.settings,{playStyle:'full',defMode:'play',pregame:false,halftime:false,playbook:'core'})});
  await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(300);
  await p.evaluate(DRIVER);await p.evaluate(()=>{S.paused=true});
  const toDef=()=>p.evaluate(()=>__T3.until(()=>S.phase==='presnap'&&!uOff()&&__T3.vis('#call')&&S.down<4&&S.los<85,900,false));
  if(!await toDef()){bad.push('never reached a defensive snap');return p}
  /* helpers in the page: a pass play for the CPU, the shell the safeties show, field → screen (2D) */
  await p.evaluate(()=>{window.__D={
    pass(){return playByName('Curl Flat')||PLAYBOOK.find(x=>x.cat==='pass'&&!x.screen&&!x.special&&!x.hail)},
    set(pc,pr,cov,disg,asg){S.clockRun=false;S.clock=Math.max(S.clock,90);S.aiPlay=pc;const dd=ddInit();dd.pr=pr;dd.disg=disg||'none';dd.asg=asg||{};S.defFront='nickel';S.defCall=cov;setupFormation(pc,1);for(const p of P){if(p._gx!=null){p.x=p._gx;p.y=p._gy;p._gx=null}}},
    rush(){return DEF.filter(d=>d.cov&&d.cov.type==='rush').length},
    shell(){const L=S.los,[a,c]=DEF.filter(d=>d.role==='S');if(!a||!c)return '?';return a.x>L+11&&c.x>L+11&&Math.abs(a.x-c.x)<3&&Math.abs(a.y-c.y)>12?'2':'1'},   /* two deep halves vs a deep middle */
    scr(x,y){return [(x-cam.x)*scE()+W/2,(y-cam.y)*scE()*VY+midY()]},
    snap(sec){S.dlook=null;aiSnapT=0;startPlay(S.aiPlay);for(let i=0;i<sec*60&&S.phase==='live';i++)__T3.step()},
    async back(){const ok=await __T3.until(()=>S.phase==='presnap'&&!uOff()&&__T3.vis('#call')&&S.down<4&&S.los<85,900,false);if(!ok)console.error('back failed '+JSON.stringify({ph:S.phase,off:uOff(),call:__T3.vis('#call'),down:S.down,los:S.los,q:S.q,clock:S.clock,paused:S.paused,opt:__T3.vis('#opt'),card:__T3.vis('#card'),pt:play&&+play.t.toFixed(1),bs:ball.state,car:play&&play.carrier&&play.carrier.key,side:play&&play.carrier&&play.carrier.side,thr:play&&play.thrown,ty:play&&play.type,st:!!(play&&play.st),ended:play&&play.ended,res:play&&play.result&&play.result.kind,deadT}));return ok}}});
  /* 1. each pressure package rushes its count (over Cover 3 and Cover 1), with its timing */
  const pr=await p.evaluate(()=>{const out={},pc=__D.pass();for(const cov of ['cover3','man']){__D.set(pc,'none',cov);const base=__D.rush();
    for(const k in PRESS){__D.set(pc,k,cov);out[cov+':'+k]={got:__D.rush(),want:base+PRESS_ADD[k],dly:DEF.some(d=>d.cov.dly>0),drop:DEF.some(d=>d.role==='DL'&&d.cov.type!=='rush'),cont:DEF.filter(d=>d.cov.cont).length}}}return out});
  for(const k in pr){const r=pr[k];if(r.got!==r.want)bad.push(`${k} rushes ${r.got}, want ${r.want}`)}
  if(!pr['cover3:mike'].dly)bad.push('Mike blitz is not delayed');if(!pr['cover3:zone'].drop)bad.push('zone blitz: no end drops');if(pr['cover3:edge'].cont<2)bad.push('edge pressure: ends do not contain');
  log.push('pressure '+Object.entries(pr).map(([k,r])=>k.split(':')[1]+'='+r.got).slice(0,8).join(' '));
  /* the rush count at the snap (S.snapRush) for a six-man call */
  const six=await p.evaluate(()=>{__D.set(__D.pass(),'six','man');const want=__D.rush();__D.snap(.1);return {want,got:S.snapRush}});
  if(six.got!==six.want)bad.push(`6-man at the snap rushed ${six.got}, want ${six.want}`);
  /* 2. disguises: Cover 3 shown 2-high rotates to 1-high; Cover 2 shown 1-high rotates to 2-high */
  for(const [cov,show,real] of [['cover3','2','1'],['cover2','1','2']]){
    if(!await p.evaluate(()=>__D.back())){bad.push('no snap for the disguise check');break}
    let r=null;for(let tries=0;tries<4;tries++){if(tries&&!await p.evaluate(()=>__D.back()))break;
    r=await p.evaluate(([cov])=>{__D.set(__D.pass(),'none',cov,'none');const none=S.disg;__D.set(__D.pass(),'none',cov,'rot');const disg=S.disg&&{...S.disg},pre=__D.shell(),sf=DEF.filter(d=>d.role==='S'&&d.cov.type==='zone').map(d=>[d,hyp(d.x-d.cov.x,d.y-d.cov.y)]);__D.snap(1.7);
      /* the rotation: how far the safeties closed on their real landmarks */const rot=Math.max(0,...sf.map(([d,d0])=>d0-hyp(d.x-d.cov.x,d.y-d.cov.y)));return {none,disg,pre,post:__D.shell(),rot:+rot.toFixed(1),ph:S.phase,saf:DEF.filter(d=>d.role==='S').map(d=>[+(d.x-S.los).toFixed(1),+(d.y-CEN).toFixed(1),d.cov.k||d.cov.type])}},[cov]);
    if(r.ph==='live')break}   /* the play ended inside the window: snap it again */
    log.push(`disguise ${cov} ${JSON.stringify(r)}`);
    if(!r.disg||r.disg.show!==show||r.disg.real!==real)bad.push(`${cov}: S.disg ${JSON.stringify(r.disg)}`);if(r.none)bad.push(`${cov}: no disguise asked, but S.disg is set`);
    if(r.pre!==show)bad.push(`${cov}: pre-snap shows ${r.pre}-high, want ${show}`);if(!(r.rot>=3&&(r.post===real||r.rot>=5)))bad.push(`${cov}: after the snap ${r.post}-high (rotated ${r.rot} yd), want ${real}`);
  }
  /* 3. manual jobs through the Adjust menu and real taps: man on a tapped receiver, a zone drop, a spy */
  if(!await p.evaluate(()=>__D.back()))bad.push('no snap for the jobs check');
  else{
    const m=await p.evaluate(()=>{__D.set(__D.pass(),'none','cover3','none');dcCommit('nickel','cover3','none');for(const p of P){if(p._gx!=null){p.x=p._gx;p.y=p._gy;p._gx=null}}
      S.paused=false;document.querySelector('#dsnapAdj').click();const open=!document.querySelector('#dadjMenu').hidden,held=aiSnapT===0;
      const lb=DEF.find(d=>d.key==='LB0'),tgt=OFF.filter(o=>eligible(o)&&o.key!=='R'&&!(lb.cov.type==='man'&&lb.cov.tgt===o)).sort((a,c)=>(a.role==='TE'?-9:0)+hyp(a.x-lb.x,a.y-lb.y)-(c.role==='TE'?-9:0)-hyp(c.x-lb.x,c.y-lb.y))[0],d0=hyp(tgt.x-lb.x,tgt.y-lb.y);
      let [sx,sy]=__D.scr(lb.x,lb.y);__T3.ptr('pointerdown',sx,sy);__T3.ptr('pointerup',sx,sy);const sel=S.dsel;
      const mb=document.querySelector('#dadjMenu [data-g="man"]');if(mb)mb.click();[sx,sy]=__D.scr(tgt.x,tgt.y);__T3.ptr('pointerdown',sx,sy);__T3.ptr('pointerup',sx,sy);
      const a=S.dd.asg.LB0;
      /* a zone drop (the far corner to the hook) and a spy, through the job menu */
      const cb=DEF.find(d=>d.key==='CB0');[sx,sy]=__D.scr(cb.x,cb.y);__T3.ptr('pointerdown',sx,sy);__T3.ptr('pointerup',sx,sy);const hb=document.querySelector('#dadjMenu [data-g="hook"]');if(hb)hb.click();
      const lb1=DEF.find(d=>d.key==='LB1');[sx,sy]=__D.scr(lb1.x,lb1.y);__T3.ptr('pointerdown',sx,sy);__T3.ptr('pointerup',sx,sy);const sb=document.querySelector('#dadjMenu [data-g="spy"]');if(sb)sb.click();
      S.paused=true;const marks=dMarks(),mk={zone:marks.filter(x=>x.k==='zone').length,man:marks.filter(x=>x.k==='man').length,blitz:marks.filter(x=>x.k==='blitz'||x.k==='rush').length,spy:marks.filter(x=>x.k==='spy').length};
      const L0=DEF.find(d=>d.key==='LB0'),C0=DEF.find(d=>d.key==='CB0'),L1=DEF.find(d=>d.key==='LB1');
      const out={open,held,sel,asg:a,tgtKey:tgt.key,d0,man:L0.cov.type==='man'&&L0.cov.tgt.key===tgt.key,zone:C0.cov.type==='zone'&&C0.cov.k==='hook',spy:L1.cov.type==='spy',mk,z0:hyp(C0.x-C0.cov.x,C0.y-C0.cov.y)};
      document.querySelector('#dadjMenu [data-g="back"]')?.click();document.querySelector('#dadjMenu [data-a="done"]')?.click();out.closed=document.querySelector('#dadjMenu').hidden;out.resumed=aiSnapT>0;
      __D.snap(1.6);const T=KP[out.tgtKey];out.manD=hyp(L0.x-T.x,L0.y-T.y);out.zone1=hyp(C0.x-C0.cov.x,C0.y-C0.cov.y);out.spyDy=Math.abs(L1.y-Q.y);out.spyDx=L1.x-Q.x;out.ph=S.phase;return out});
    log.push('jobs '+JSON.stringify(m));
    if(!m.open||!m.held)bad.push('Adjust menu did not open / hold the snap');if(m.sel!=='LB0')bad.push('tap on LB0 did not select him: '+m.sel);
    if(!m.man)bad.push('man on the tapped receiver not assigned');if(!m.zone)bad.push('hook zone not assigned');if(!m.spy)bad.push('spy not assigned');
    if(!(m.mk.zone>=3&&m.mk.man>=1&&m.mk.blitz>=4&&m.mk.spy===1))bad.push('assignment marks missing '+JSON.stringify(m.mk));
    if(!m.closed||!m.resumed)bad.push('closing the menu did not resume the snap count');
    if(!(m.manD<Math.max(3.5,m.d0*.7)))bad.push(`man defender ${m.manD.toFixed(1)} yd from his receiver (was ${m.d0.toFixed(1)})`);
    if(!(m.zone1<Math.max(8.5,m.z0*.5)))bad.push(`zone drop: ${m.zone1.toFixed(1)} yd from the hook (was ${m.z0.toFixed(1)})`);
    if(!(m.spyDy<3.5&&m.spyDx>2))bad.push(`spy not shadowing the QB (dy ${m.spyDy.toFixed(1)}, dx ${m.spyDx.toFixed(1)})`);
  }
  /* 4. the coordinator's picks: 3-4, each with its own reason; 5. the tendencies strip follows S.aHist */
  if(!await p.evaluate(()=>__D.back()))bad.push('no snap for the sheet checks');
  else{
    const c=await p.evaluate(()=>{renderDefCall();const cps=[...document.querySelectorAll('#callRow .dcp .cp')];return {n:cps.length,auto:cps[0]&&cps[0].dataset.dc,why:cps.map(b=>(b.querySelector('small')||{}).textContent||''),t:cps.map(b=>(b.querySelector('b')||{}).textContent||'')}});
    log.push('picks '+c.t.map((t,i)=>t+' ('+c.why[i]+')').join(' | '));
    if(c.n<3||c.n>4)bad.push('coordinator picks: '+c.n);if(c.auto!=='auto')bad.push('first pick is not data-dc=auto');
    if(c.why.some(w=>w.length<6)||new Set(c.why).size!==c.why.length)bad.push('pick reasons missing or repeated');
    const t=await p.evaluate(()=>{const tg=Math.max(1,Math.round(S.firstDownX-S.los)),mk=(p,f,c,tn)=>({id:1,p,dn:S.down,tg,f,c,tn});
      S.aHist=[mk(true,'Gun Trips','Mesh','#8 Tester'),mk(true,'Gun Trips','Mesh','#8 Tester'),mk(true,'Gun Trips','Mesh','#8 Tester'),mk(true,'Gun Bunch','Smash','#3 Other'),mk(true,'Gun Trips','Mesh','#8 Tester'),mk(false,'I-Form','Power',null)];
      renderDefCall();const e=document.querySelector('#dTend'),a={pass:e&&e.dataset.pass,txt:e&&e.textContent};
      S.aHist=S.aHist.map(x=>({...x,p:false,c:'Inside Zone',tn:null}));S.aHist[0].p=true;renderDefCall();const e2=document.querySelector('#dTend');return {a,b:{pass:e2&&e2.dataset.pass,txt:e2&&e2.textContent}}});
    log.push('tendencies '+JSON.stringify(t));
    if(t.a.pass!=='83'||!/Pass 83%/.test(t.a.txt)||!/Gun Trips/.test(t.a.txt)||!/Mesh/.test(t.a.txt)||!/#8 Tester/.test(t.a.txt))bad.push('tendencies strip (pass-heavy) wrong: '+JSON.stringify(t.a));
    if(t.b.pass!=='17'||!/Run 83%/.test(t.b.txt))bad.push('tendencies strip (run-heavy) wrong: '+JSON.stringify(t.b));
    /* 6. the CPU QB checks out vs a shown blitz more than vs a plain look */
    const au=await p.evaluate(()=>{const r={};for(const dg of ['blitz','none']){let n=0,a=0;for(let i=0;i<220;i++){const pc=aiChoosePlay();if(!pc||pc.special)continue;__D.set(pc,'none','cover3',dg);if(!S.dlook)continue;n++;if(cpuCheck(pc)!==pc)a++}r[dg]={n,a,rate:+(a/Math.max(1,n)).toFixed(3)}}return r});
    log.push('cpu QB audibles '+JSON.stringify(au));
    if(!(au.blitz.rate>=.08&&au.blitz.rate>=au.none.rate+.05))bad.push('CPU QB audible rate vs a shown blitz too low '+JSON.stringify(au));
  }
  return p;
}

/* balance: full games simmed on the real engine (Key moments with no moments: S.ff end to end) */
async function balance(b,errs,build,games){
  const tot={g:0,pts:0,plays:0,yds:0,att:0,sk:0,int:0,secs:0};
  for(let g=0;g<games;g++){
    let p=null;try{
      p=await boot(b,errs,build);await p.evaluate(()=>{Object.assign(LG.settings,{playStyle:'km',defMode:'play',pregame:false,halftime:false});kmWhy=()=>null});
      await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();const t0=Date.now();
      const r=await p.evaluate(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms)),vis=s=>{const e=document.querySelector(s);return e&&!e.hidden};
        for(let n=0;n<200000&&S.phase!=='over';n++){
          if(vis('#studio')){document.querySelector('#studioGo').click();await sleep(30);continue}
          if(vis('#card')&&cardNext){cardNext();continue}
          if(vis('#opt')){document.querySelector('#optRow button').click();continue}
          if(!S.ff){if(S.phase==='presnap'||S.phase==='kick')kmResume();await sleep(20);continue}
          for(let i=0;i<4000&&S.ff&&S.phase!=='over';i++)if(!ffStep())break;await sleep(2)}
        const s=S.stats||{},o=S.ostats||{};return {over:S.phase==='over',score:S.score.slice(),plays:(s.plays||0)+(o.plays||0),yds:(s.passYds||0)+(s.rushYds||0)+(o.passYds||0)+(o.rushYds||0),att:(s.att||0)+(o.att||0),sk:(s.sacks||0)+(o.sacks||0),int:(s.int||0)+(o.int||0)}});
      if(r.over){tot.g++;tot.pts+=r.score[0]+r.score[1];tot.plays+=r.plays;tot.yds+=r.yds;tot.att+=r.att;tot.sk+=r.sk;tot.int+=r.int;tot.secs+=(Date.now()-t0)/1000}
      else errs.push('balance game did not finish');
    }catch(e){console.log('balance game skipped: '+e.message.split('\n')[0])}
    if(p)await p.close().catch(()=>{});
  }
  const n=Math.max(1,tot.g);
  return {games:tot.g,ppg:+(tot.pts/n/2).toFixed(2),sackRate:+(tot.sk/Math.max(1,tot.att+tot.sk)).toFixed(4),intRate:+(tot.int/Math.max(1,tot.att)).toFixed(4),ypp:+(tot.yds/Math.max(1,tot.plays)).toFixed(3),plays:+(tot.plays/n).toFixed(1),secPerGame:+(tot.secs/n).toFixed(1),raw:tot};
}

(async()=>{const b=await Q.launch(),errs=[],bad=[],log=[];
  if(!args.includes('--balance-only'))try{const p=await functional(b,errs,bad,log);await p.close()}catch(e){bad.push('functional: '+e.message.split('\n')[0])}
  log.forEach(l=>console.log('  ',l));
  try{
    const mine=await balance(b,errs,BUILD,GAMES);console.log('BALANCE this build',JSON.stringify(mine));
    if(!(mine.games>0&&mine.ppg>2&&mine.ppg<60&&mine.ypp>2.5&&mine.ypp<12))bad.push('balance numbers out of range '+JSON.stringify(mine));
    if(BASE){const base=await balance(b,errs,BASE,GAMES);console.log('BALANCE base      ',JSON.stringify(base));
      const d=k=>base[k]?((mine[k]-base[k])/base[k]*100).toFixed(1)+'%':'n/a';console.log('BALANCE change    ',JSON.stringify({ppg:d('ppg'),sackRate:d('sackRate'),intRate:d('intRate'),ypp:d('ypp')}))}
  }catch(e){bad.push('balance: '+e.message.split('\n')[0])}
  const all=[...bad,...errs];console.log('ERRORS',all.length?all.slice(0,20):'none');await b.close();process.exit(all.length?1:0)})();
