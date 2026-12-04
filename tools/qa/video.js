/* Highlight videos (08xv): the bot plays one user game (2D view while it plays, for speed), then in the real 3D view:
   1. the post-game Highlights card lists every clip with Watch / Save video, plus Save reel;
   2. one clip saved through the UI (Save video → format sheet → Make the video): MediaRecorder (WebM in Chromium) into a
      download of plausible size, a blob whose decoded duration and size match the plan (1280×720), the renderer held at
      1280×720 mid-render with "Rendering m:ss / m:ss" showing;
   3. the game renders normally afterwards: pixel ratio, canvas size, G3 size and 08v's hold put back; a highlight
      plays in 3D at the screen's size and is not blank;
   4. Cancel mid-render (vertical 1080×1920): no file, recorder inactive, every track ended, audio taps gone, state back;
   5. a reel of 3 clips through a stubbed window.webkit.messageHandlers.video: begin, chunks 0…n-1 in order (acks,
      four in flight), end; the reassembled bytes equal the blob; awake on / off; the reel's duration matches its plan.
   NODE_PATH=$(npm root -g) node tools/qa/video.js [web/index.html] [outdir]            */
const Q=require('./_boot'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const OUT=process.argv[3]||'/tmp/gl-video';
const PH=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqGeoBwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
const DRIVE=async()=>{const vis=s=>{const e=document.querySelector(s);return e&&!e.hidden},log={plays:0,errs:[]};
  function step(){const real=1/60;
    if(S.phase==='presnap'){if(S.clockRun&&!S.ot&&!S.conv&&S.preRun<CLK.preCap){const d=Math.min(real*CLK.pre,CLK.preCap-S.preRun);S.clock=Math.max(0,S.clock-d);S.preRun+=d;if(S.clock<=0)presnapExpire()}
      if(!uOff()&&aiSnapT>0){aiSnapT-=real;if(aiSnapT<=0){aiSnapT=0;startPlay(S.aiPlay)}}}
    else if(S.phase==='kick'){updateKick(real)}else if(S.phase==='replay'){endReplay()}
    else if((S.phase==='live'||S.phase==='dead')&&play){simulate(real/2);simulate(real/2);if(S.phase==='dead'){deadT-=real;if(deadT<=0){log.plays++;applyResult()}}}
    if(typeof BC!=='undefined'&&BC.tick)BC.tick(real)}
  for(let n=0;n<600000;n++){if(S.phase==='over')break;const idle=S.phase==='wait'||S.phase==='kick'&&(!kick||kick.done);if(n%300===0||idle)await new Promise(r=>setTimeout(r,idle?30:0));
    if(vis('#studio')&&document.querySelector('#studioGo')){document.querySelector('#studioGo').click();continue}
    if(vis('#card')&&document.querySelector('#dcGo')){document.querySelector('#dcGo').click();continue}
    if(vis('#celebSheet')){const c=document.querySelector('#celebRow [data-c]');if(c)c.click();continue}
    if(vis('#opt')){const bs=[...document.querySelectorAll('#optRow button')];if(bs[0])bs[0].click();continue}
    if(S.phase==='presnap'&&uOff()&&vis('#call')){if(S.down===4&&!S.conv){if(fgDist()<=48)callSpecial('fg');else callSpecial('punt');continue}
      const pool=PLAYBOOK.filter(x=>!x.hail&&!x.special);pickPlay(pool[Math.floor(Math.random()*pool.length)]);continue}
    if(S.phase==='presnap'&&uOff()&&vis('#snapBar')){startPlay(S.pc);continue}
    if(S.phase==='presnap'&&!uOff()&&vis('#call')){const a=document.querySelector('[data-dc="auto"]');if(a)a.click();else{const d=document.querySelector('#call [data-dc]');if(d)d.click()}continue}
    if(S.phase==='kick'&&kick){if(kick.stage==='aim'&&Math.abs(kick.ang)<.05)kickTap();else if(kick.stage==='power'&&kick.pow>.95)kickTap()}
    if(S.phase==='live'&&uOff()&&play&&play.type==='pass'&&!play.thrown&&!play.scramble&&play.carrier===Q&&play.t>1.6){let best=null,bs=-1;for(const r of OFF){if(!eligible(r)||r.blocker)continue;const [,dd]=nearest(DEF,r.x,r.y);const s=dd+Math.max(0,r.x-S.los)*.05;if(s>bs){bs=s;best=r}}if(best)aiThrow(best)}
    try{step()}catch(e){log.errs.push(e.message);break}}
  return {score:S.score,phase:S.phase,plays:log.plays,errs:log.errs,clips:HLC.list.length}};
/* decoded length and size of the last video (VX.last.blob, kept under window.__VXQA__); WebM from MediaRecorder has no
   duration in its header, so the player is sent to the end first */
const MEASURE=async()=>{const L=VX.last;if(!L||!L.blob)return null;const u=URL.createObjectURL(L.blob),v=document.createElement('video');v.muted=true;v.preload='auto';v.src=u;
  await new Promise(r=>{v.onloadedmetadata=r;v.onerror=r;setTimeout(r,10000)});
  if(!isFinite(v.duration)){v.currentTime=1e7;await new Promise(r=>{v.ondurationchange=()=>{if(isFinite(v.duration))r()};v.ontimeupdate=()=>{if(isFinite(v.duration))r()};setTimeout(r,10000)})}
  const o={dur:+(+v.duration).toFixed(2),w:v.videoWidth,h:v.videoHeight,size:L.size,type:L.type,mime:L.mime,plan:L.dur,clips:L.clips};URL.revokeObjectURL(u);return o};
(async()=>{fs.mkdirSync(OUT,{recursive:true});const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),errs=[],fail=m=>{errs.push('QA '+m);console.log('FAIL',m)};
const p=await Q.newPage(b,844,390,errs,1,{gl3d:true});
await p.addInitScript(()=>{window.__QA2D__=1;window.__VXQA__=1});
await p.route('https://a.espncdn.com/**',r=>r.fulfill({status:200,contentType:'image/png',body:PH,headers:{'Access-Control-Allow-Origin':'*'}}));
await p.goto(Q.pageURL(process.argv[2]));await p.waitForSelector('#slotNew-1',{timeout:15000});
await Q.startDynasty(p,'UGA');
await p.evaluate(()=>{LG.settings.defMode='play';LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.ssShow=false});
await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(400);
const shot=async n=>{await p.waitForTimeout(200);await p.screenshot({path:`${OUT}/${n}.png`})};
const t0=Date.now();const g=await p.evaluate(DRIVE);console.log('GAME',JSON.stringify(g),((Date.now()-t0)/1000).toFixed(0)+'s');
if(g.phase!=='over')fail('the game did not finish');if(!g.clips)fail('no clips captured');
await p.waitForTimeout(3600);
/* ---------- 1. the post-game card ---------- */
const post=await p.evaluate(()=>{const c=document.querySelector('#postBody .vx-post');return {card:!!c,rows:c?c.querySelectorAll('.vx-row').length:0,save:c?c.querySelectorAll('[data-vxs]').length:0,watch:c?c.querySelectorAll('[data-vxw]').length:0,
  reel:!!(c&&c.querySelector('[data-vx="post:reel"]')),clips:hlGame().length,shown:!document.querySelector('#post').hidden,after:c&&c.previousElementSibling&&c.previousElementSibling.classList.contains('hero')}});
console.log('POST',JSON.stringify(post));if(!post.card)fail('no Highlights card after the game');else{if(post.rows!==post.clips||post.save!==post.clips||post.watch!==post.clips)fail('the card does not list every clip with Watch and Save video');if(post.clips>1&&!post.reel)fail('no Save reel on the card')}
await shot('post-card');
/* ---------- 2. one clip through the UI, in 3D ---------- */
await p.evaluate(()=>{window.__QA2D__=0;G2D=null;applyStyle();if(typeof g3Quality==='function')g3Quality('perf',{hold:true})});
const before=await p.evaluate(()=>({W,H,DPR}));
await p.click('#postBody .vx-post [data-vxs="post:0"]');await p.waitForTimeout(300);
const ask=await p.evaluate(()=>({sheet:!!document.querySelector('#vxAsk'),fmts:[...document.querySelectorAll('#vxAsk [data-f]')].map(b=>b.dataset.f+':'+b.getAttribute('aria-checked')),title:(document.querySelector('#vxAsk .vxa-t')||{}).textContent}));
console.log('SHEET',JSON.stringify(ask));if(!ask.sheet)fail('Save video did not open the format sheet');await shot('sheet');
const dlP=p.waitForEvent('download',{timeout:200000});
await p.click('#vxGo');
let mid=null;for(let i=0;i<80&&!mid;i++){await p.waitForTimeout(250);mid=await p.evaluate(()=>{const j=VX.job;if(!j||!j.live||j.T<3)return null;return {T:+j.T.toFixed(1),dur:+j.dur.toFixed(1),cw:G3.cv&&G3.cv.width,ch:G3.cv&&G3.cv.height,phase:S.phase,st:document.querySelector('#vxSt').textContent,mime:j.mime,audio:!!j.au,tracks:j.tracks.map(t=>t.kind+':'+t.readyState)}})}
console.log('MID',JSON.stringify(mid));await shot('rendering');
if(!mid)fail('the render did not start');else{if(mid.cw!==1280||mid.ch!==720)fail(`renderer not at 1280x720 mid-render (${mid.cw}x${mid.ch})`);if(!/^Rendering \d:\d\d \/ \d:\d\d$/.test(mid.st))fail('no "Rendering m:ss / m:ss" progress: '+mid.st);if(mid.phase!=='hl')fail('not playing the clip while rendering');if(!mid.audio)fail('no audio track in the recording')}
let dl=null;try{dl=await dlP}catch(e){fail('no download: '+e.message)}
if(dl){const f=path.join(OUT,dl.suggestedFilename());await dl.saveAs(f);const sz=fs.statSync(f).size;const head=fs.readFileSync(f).subarray(0,12);
  console.log('DOWNLOAD',dl.suggestedFilename(),sz,'bytes',head.toString('hex').slice(0,24));if(sz<60000)fail('downloaded video too small: '+sz);
  const webm=head[0]===0x1a&&head[1]===0x45&&head[2]===0xdf&&head[3]===0xa3,mp4=head.subarray(4,8).toString()==='ftyp';if(!webm&&!mp4)fail('the file is neither WebM nor MP4')}
const m1=await p.evaluate(MEASURE);console.log('VIDEO 1',JSON.stringify(m1));
if(!m1)fail('no blob kept for QA');else{const mk=await p.evaluate(()=>VX.last.marks);console.log('  marks',JSON.stringify(mk));if(!mk||mk.lt==null)fail('the lower third never showed');if(!mk||mk.slow==null)fail('the replay never reached slow motion');if(!(m1.size>60000))fail('blob too small');if(!(m1.dur>m1.plan*.8&&m1.dur<m1.plan*1.25))fail(`duration ${m1.dur}s vs plan ${m1.plan}s`);if(m1.w!==1280||m1.h!==720)fail(`video is ${m1.w}x${m1.h}`);
  const kbps=m1.size*8/1000/m1.dur;console.log('  bitrate',kbps.toFixed(0),'kbps');if(kbps<80||kbps>9000)fail('implausible bitrate '+kbps.toFixed(0))}
/* ---------- 3. the game renders normally afterwards ---------- */
const aft=await p.evaluate(()=>({pr:G3.R.getPixelRatio(),cw:G3.cv.width,ch:G3.cv.height,css:G3.cv.style.width+'x'+G3.cv.style.height,g3:G3.w+'x'+G3.h,W,H,hold:GQ.hold,phase:S.phase,hl:HLP.on,job:!!VX.job,ov:!!document.querySelector('#vxRun'),post:!document.querySelector('#post').hidden,muted,
  taps:VX.last&&VX.last.size>0}));
console.log('AFTER',JSON.stringify(aft));
if(aft.cw!==Math.floor(aft.W*aft.pr)||aft.ch!==Math.floor(aft.H*aft.pr))fail(`canvas not restored: ${aft.cw}x${aft.ch} for ${aft.W}x${aft.H}@${aft.pr}`);if(aft.g3!==aft.W+'x'+aft.H)fail('G3 size not restored '+aft.g3);
if(aft.css!==aft.W+'px'+'x'+aft.H+'px')fail('canvas CSS size changed '+aft.css);if(aft.hold!==true)fail('08v hold not put back');if(aft.phase!=='over'||aft.hl||aft.job||aft.ov||!aft.post)fail('state not restored after the video');
const play3d=await p.evaluate(async()=>{const ok=hlPlay(hlGame().slice(0,1),{title:'QA'});await new Promise(r=>setTimeout(r,1600));HLP.hold=true;draw(performance.now());
  const t=document.createElement('canvas');t.width=48;t.height=24;const g=t.getContext('2d');g.drawImage(G3.cv,0,0,48,24);const d=g.getImageData(0,0,48,24).data;let m=0,v=0,n=d.length/4;for(let i=0;i<d.length;i+=4)m+=d[i]+d[i+1]+d[i+2];m/=n;for(let i=0;i<d.length;i+=4){const q=d[i]+d[i+1]+d[i+2]-m;v+=q*q}
  return {ok,cw:G3.cv.width,ch:G3.cv.height,W,H,pr:G3.R.getPixelRatio(),sd:+Math.sqrt(v/n).toFixed(1),save:!!document.querySelector('#hlSave')}});
console.log('3D AFTER',JSON.stringify(play3d));await shot('theater-save');
if(!play3d.ok)fail('highlight would not play after the video');if(play3d.sd<6)fail('3D frame blank after the video');if(play3d.cw!==Math.floor(play3d.W*play3d.pr))fail('3D canvas wrong size after the video');if(!play3d.save)fail('no Save video in the theater');
await p.evaluate(()=>{HLP.hold=false;hlStop()});await p.waitForTimeout(300);
/* ---------- 4. Cancel mid-render (vertical) ---------- */
let dl2=null;p.on('download',d=>{dl2=d});
await p.evaluate(()=>{window.__vxr=vxRun(hlGame().slice(0,1),{fmt:'vert',kind:'clip'})});
let cm=null;for(let i=0;i<60&&!cm;i++){await p.waitForTimeout(200);cm=await p.evaluate(()=>{const j=VX.job;if(!j||!j.live||j.T<2)return null;window.__vxj=j;return {T:+j.T.toFixed(1),cw:G3.cv.width,ch:G3.cv.height}})}
console.log('CANCEL MID',JSON.stringify(cm));await shot('rendering-vertical');if(!cm)fail('vertical render did not start');else if(cm.cw!==1080||cm.ch!==1920)fail(`vertical renderer at ${cm.cw}x${cm.ch}`);
await p.click('#vxX');await p.waitForTimeout(2500);
const cx=await p.evaluate(async()=>{const r=await Promise.race([window.__vxr,new Promise(x=>setTimeout(()=>x('pending'),3000))]),j=window.__vxj||{};
  return {r,rec:j.rec&&j.rec.state,tracks:(j.tracks||[]).map(t=>t.readyState),au:j.au===null,job:!!VX.job,ov:!!document.querySelector('#vxRun'),phase:S.phase,hl:HLP.on,cw:G3.cv.width,W,pr:G3.R.getPixelRatio(),g3:G3.w+'x'+G3.h,H,muted}});
console.log('CANCELLED',JSON.stringify(cx));
if(!cx.r||cx.r==='pending'||cx.r.ok||!cx.r.cancelled)fail('cancel did not end the job as cancelled');if(cx.rec!=='inactive')fail('recorder still running');if(cx.tracks.some(t=>t!=='ended'))fail('a track is still live');
if(!cx.au)fail('audio taps left connected');if(cx.job||cx.ov||cx.hl||cx.phase!=='over')fail('state not restored after cancel');if(cx.cw!==Math.floor(cx.W*cx.pr)||cx.g3!==cx.W+'x'+cx.H)fail('canvas not restored after cancel');
await p.waitForTimeout(1200);if(dl2)fail('a file was saved after Cancel');
/* ---------- 5. a reel of 3 through the native chunk path (stubbed) ---------- */
await p.evaluate(()=>{const N=window.__NV={msgs:[],seqs:[],parts:[],begin:null,end:null,awake:[],fly:0,maxFly:0};
  window.webkit={messageHandlers:{video:{postMessage(m){m=JSON.parse(JSON.stringify(m));N.msgs.push(m.op);
    if(m.op==='awake')N.awake.push(m.on);
    else if(m.op==='begin')N.begin=m;
    else if(m.op==='chunk'){N.fly++;N.maxFly=Math.max(N.maxFly,N.fly);N.seqs.push(m.seq);const s=atob(m.data),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);N.parts.push(u);
      setTimeout(()=>{N.fly--;window.__videoAck&&window.__videoAck(m.id,m.seq,true)},5)}
    else if(m.op==='end'){N.end=m;setTimeout(()=>window.__videoDone&&window.__videoDone(m.id,{ok:true,detail:'com.apple.UIKit.activity.SaveToCameraRoll'}),50)}}}}}});
const reelN=await p.evaluate(()=>Math.min(3,hlGame().length));
if(reelN<3)console.log('NOTE only',reelN,'clips in this game: the reel uses them all');
/* this Chromium records MP4 too: the reel takes the WebM fallback, as a browser without MP4 recording would */
await p.evaluate(()=>{const f=MediaRecorder.isTypeSupported.bind(MediaRecorder);window.__mtf=f;MediaRecorder.isTypeSupported=t=>!/mp4/i.test(t)&&f(t)});
await p.evaluate(n=>{window.__vxr=vxRun(vxReel('game').slice(0,n),{fmt:'land',kind:'reel',title:'Game highlights'})},reelN);
for(let i=0;i<20;i++){await p.waitForTimeout(250);if(await p.evaluate(()=>VX.job&&VX.job.live&&VX.job.si>=1&&VX.job.segs[VX.job.si].k==='tv'))break}await shot('reel-clip');
const rr=await p.evaluate(async()=>{const r=await Promise.race([window.__vxr,new Promise(x=>setTimeout(()=>x('timeout'),240000))]);const N=window.__NV,tot=N.parts.reduce((a,u)=>a+u.length,0),L=VX.last;
  let same=!!(L&&L.blob&&tot===L.blob.size);if(same){const buf=new Uint8Array(await L.blob.arrayBuffer());let o=0;for(const u of N.parts){for(let i=0;i<u.length;i++)if(u[i]!==buf[o+i]){same=false;break}if(!same)break;o+=u.length}}
  return {r,ops:[N.msgs[0],N.msgs[1],N.msgs[N.msgs.length-2],N.msgs[N.msgs.length-1]],begin:N.begin&&{size:N.begin.size,chunks:N.begin.chunks,name:N.begin.name,mime:N.begin.mime},end:N.end&&{size:N.end.size,chunks:N.end.chunks},
    seqs:N.seqs.length,inOrder:N.seqs.every((s,i)=>s===i),tot,same,maxFly:N.maxFly,awake:N.awake,chunkMax:Math.max(...N.parts.map(u=>u.length)),job:!!VX.job,ov:!!document.querySelector('#vxRun'),phase:S.phase}});
console.log('REEL NATIVE',JSON.stringify(rr));
if(!rr.r||rr.r==='timeout'||!rr.r.ok)fail('reel through the native path did not finish ok');if(!rr.begin||!rr.end)fail('no begin / end message');
else{if(rr.seqs!==rr.begin.chunks||rr.end.chunks!==rr.seqs)fail('chunk count mismatch');if(!rr.inOrder)fail('chunks out of order');if(rr.tot!==rr.begin.size||rr.end.size!==rr.tot)fail('reassembled size does not match');if(!rr.same)fail('reassembled bytes differ from the video');
  if(rr.chunkMax>524288)fail('a chunk is over 512 KB');if(rr.maxFly>4)fail('more than four chunks in flight')}
if(rr.awake.join()!=='true,false')fail('awake on / off not sent: '+rr.awake.join());if(rr.begin&&(!/^video\/webm/.test(rr.begin.mime)||!/\.webm$/.test(rr.begin.name)))fail('the WebM fallback was not used: '+rr.begin.mime);
await p.evaluate(()=>{MediaRecorder.isTypeSupported=window.__mtf});if(rr.job||rr.ov||rr.phase!=='over')fail('state not restored after the reel');
const m2=await p.evaluate(MEASURE);console.log('VIDEO REEL',JSON.stringify(m2));
if(!m2||m2.clips!==reelN)fail('reel blob missing');else if(!(m2.dur>m2.plan*.8&&m2.dur<m2.plan*1.25))fail(`reel duration ${m2.dur}s vs plan ${m2.plan}s`);
await p.evaluate(()=>{delete window.webkit});
/* ---------- Home: the Highlights card ---------- */
await p.evaluate(()=>{document.querySelector('#postGo').click()});await p.waitForTimeout(700);
const home=await p.evaluate(()=>{const c=document.querySelector('.vx-card');return {card:!!c,btns:c?[...c.querySelectorAll('[data-vx]')].map(b=>b.dataset.vx):[]}});
console.log('HOME',JSON.stringify(home));if(!home.card||!home.btns.includes('game:reel'))fail('no Highlights card with Save reel on Home');await shot('home-card');
console.log('ERRORS',errs.length?errs.slice(0,15):'none');await b.close();process.exit(errs.length?1:0)})().catch(e=>{console.log('ERRORS',['QA crashed: '+(e&&e.message)]);process.exit(1)});
