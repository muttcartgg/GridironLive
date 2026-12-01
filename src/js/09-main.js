/* =========================================================
   09 · Main loop + boot
   ========================================================= */
let last=performance.now(),hudAcc=0,lastSbHidden=null;
function frame(now){
  const real=Math.min(.05,(now-last)/1000);last=now;
  try{padPoll()}catch(e){console.error(e)}
  if(S.photo){draw(now);requestAnimationFrame(frame);return}
  if(S.phase==='hl'){if(typeof hlFrame==='function')hlFrame(real,now);requestAnimationFrame(frame);return}   // 08x: a highlight playing in the 3D view
  if(lastSbHidden!==$('#sb').hidden){lastSbHidden=$('#sb').hidden;resize()}
  if(S.slowT>0){S.slowT-=real;S.ts=.32}else S.ts=Math.min(1,S.ts+real*2.5);
  let dt=real*S.ts;if(S.hitStop>0){S.hitStop-=real;if(S.phase==='live'||S.phase==='dead')dt=0}   // hit-stop (05 hitStop)
  const active=!S.paused&&!['hub','boot','over','menu'].includes(S.phase);
  /* Key moments (05h): while simming, the engine fast-forwards with no field rendering */
  if(active&&!S.ff&&LG&&LG.rtg)rtgFrame();   // Road to Glory (05i): special teams are simmed
  if(active&&S.ff){kmPump(real);hudAcc+=real;if(hudAcc>.1){hudAcc=0;hud()}requestAnimationFrame(frame);return}
  if(!active&&(S.phase==='over'||S.phase==='hub'&&!S.home)&&(S.ff||AUTO.shown))autoIdle();
  if(active){
    if(S.phase==='presnap'){
      if(uOff()&&!S.conv){S.playClock-=real;if(S.playClock<=0)delayOfGame()}
      /* running game clock between plays (capped so thinking about a call can't burn a whole quarter) */
      if(S.clockRun&&!S.ot&&!S.conv&&S.preRun<CLK.preCap){if(S.clockHold>0)S.clockHold-=real;else{const d=Math.min(real*CLK.pre,CLK.preCap-S.preRun);S.clock=Math.max(0,S.clock-d);S.preRun+=d;if(S.clock<=0)presnapExpire()}}
      if(!uOff()&&aiSnapT>0){aiSnapT-=real;if(aiSnapT<=0&&S.phase==='presnap'){aiSnapT=0;startPlay(S.aiPlay)}}
      for(const p of P){p.fallP=lerp(p.fallP,0,.12);p.z=Math.max(0,(p.z||0)-real*3)}
      formTick(real);motionTick(real);
    }
    else if(S.phase==='kick'){updateKick(real);drawKick()}
    else if(S.phase==='replay'){if(typeof updateReplay==='function')updateReplay(real)}
    else if((S.phase==='live'||S.phase==='dead')&&play){
      const n=dt>.02?3:2,sp=S.auto?AUTO.speed:1;for(let i=0;i<n*sp;i++)simulate(dt/n);   /* Coach mode 2x: twice the steps */
      if(S.phase==='live'&&typeof recFrame==='function')recFrame(dt);
      if(S.phase==='dead'){deadT-=real*(S.auto?AUTO.speed:1);if(deadT<=0)applyResult()}
    }
    else for(const p of P){p.fallP=lerp(p.fallP,p.fallen?1:0,.12);p.z=Math.max(0,(p.z||0)-real*3)}
    if(typeof BC!=='undefined')BC.tick(real);
    updateParticles(dt);updateWeather(real);updateCam(real);draw(now);
    /* camera cut (08 camCut): a short dip from dark so the new shot reads as a cut, not a jump */
    if(S.cutA>0){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle=`rgba(5,8,13,${(.5*S.cutA*S.cutA).toFixed(3)})`;ctx.fillRect(0,0,W,H);S.cutA=Math.max(0,S.cutA-real*4.5)}
    hudAcc+=real;if(hudAcc>.1){hudAcc=0;hud();apBarTick()}
  }else if(S.phase==='over'&&(S.stormT>0||typeof G3!=='undefined'&&G3.est)){if(S.stormT>0)S.stormT-=real;updateParticles(real);draw(now)}   // 08t: the final beauty shot keeps drawing
  requestAnimationFrame(frame);
}
addEventListener('pagehide',()=>flushSave());
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave()});
/* the splash (src/index.html, 02-splash.css): the bar fills and it fades out once the title screen has drawn */
function splashDone(){const s=document.getElementById('launch');if(!s||s._done)return;s._done=1;s.classList.add('done');setTimeout(()=>s.remove(),600)}
function boot(){resize();importLegacy();showSlots();requestAnimationFrame(t=>{last=t;splashDone();frame(t)});
  /* iOS: ask the shell for the current safe areas, then pull the saves it did not inject at launch in the background */
  try{const h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.device;if(h)h.postMessage('ready')}catch(e){}KV.prefetch()}
boot();
