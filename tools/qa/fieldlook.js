/* Settings › Look › Field look (08v-look): Realistic (the default) vs Broadcast, in real WebGL.
   1. the default (no key in the save) is Realistic; the Look card's switch sets Broadcast, which survives a reload of the
      page and the slot; switching back to Realistic survives too; a save without the key loads as Realistic
   2. in a game, each look applies: Realistic = filmic tone mapping with its own grade and exposure, the PMREM sky light as scene.environment, the tighter
      shadow box, contact shadows, the grass detail map on the turf and through the paint, the athletes' cloth / helmet
      materials; Broadcast = ACES, no environment, the original shadow fit and materials
   3. day, night and snow render in both looks with no WebGL error, no shader error and a non-blank canvas, and every
      Realistic frame differs from its Broadcast twin
   4. frame time: the same presnap frame in both looks (medians of 7, three alternating rounds, gl.finish, every frame
      really drawn), Realistic within FT_BUDGET× Broadcast
   5. replay depth of field turns on in a Realistic replay (Balanced) and off after it
   NODE_PATH=$(npm root -g) node tools/qa/fieldlook.js [web/index.html] [outdir]            */
const Q=require('./_boot'),fs=require('fs'),path=require('path'),{DRIVER}=require('./threed.js');
const OUT=process.argv[3]||path.join(Q.ROOT,'tools','qa','out-look');fs.mkdirSync(OUT,{recursive:true});
const FT_BUDGET=1.6;
(async()=>{const b=await Q.launch(),errs=[],fail=m=>{errs.push(m);console.log('FAIL',m)},ok=(c,m)=>{if(!c)fail(m);else console.log('ok',m)};
try{
  const p=await Q.newPage(b,844,390,errs,1,{gl3d:true});await p.goto(Q.pageURL(process.argv[2]));await p.waitForTimeout(400);
  await Q.startDynasty(p,'UGA');
  await p.evaluate(()=>{LG.settings.defMode='play';LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.estShot=false;LG.settings.style='3d';applyStyle()});
  /* 1. default and persistence through the Settings card */
  ok(await p.evaluate(()=>LG.settings.fieldLook==null&&g3lWant()==='real'),'a new dynasty (no fieldLook key) is Realistic');
  const card=await p.evaluate(()=>{showHub('settings');const c=document.querySelector('#lookCard'),s=document.querySelector('#sx-fieldLook');
    return {card:!!c,btns:s?[...s.querySelectorAll('button')].map(x=>x.dataset.v+':'+x.getAttribute('aria-pressed')+':'+Math.round(x.getBoundingClientRect().height)):[]}});
  ok(card.card&&card.btns.length===2&&/real:true/.test(card.btns.join())&&card.btns.every(x=>+x.split(':')[2]>=40),'Settings › Look card with Realistic / Broadcast, Realistic pressed, 40 px targets '+JSON.stringify(card));
  await p.click('#sx-fieldLook [data-v="bc"]');await p.waitForTimeout(150);
  ok(await p.evaluate(()=>LG.settings.fieldLook==='bc'&&g3lWant()==='bc'),'tapping Broadcast sets the look');
  const reload=async()=>{await p.evaluate(()=>saveNow());await p.reload();await p.waitForSelector('#slotGo-1',{timeout:15000});await p.click('#slotGo-1');await p.waitForTimeout(400);
    return p.evaluate(()=>({k:LG.settings.fieldLook==null?null:LG.settings.fieldLook,want:g3lWant()}))};
  let r=await reload();ok(r.k==='bc'&&r.want==='bc','Broadcast survives a reload '+JSON.stringify(r));
  await p.evaluate(()=>{showHub('settings')});await p.click('#sx-fieldLook [data-v="real"]');await p.waitForTimeout(150);
  r=await reload();ok(r.k==='real'&&r.want==='real','Realistic survives a reload '+JSON.stringify(r));
  await p.evaluate(()=>{delete LG.settings.fieldLook});r=await reload();ok(r.k==null&&r.want==='real','an older save (no key) loads as Realistic '+JSON.stringify(r));
  /* 2. into a game */
  await p.evaluate(()=>{LG.settings.defMode='play';LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.estShot=false;LG.settings.style='3d';LG.settings.gq3d='bal';applyStyle()});
  await Q.toUserGame(p);const kb=await p.$('#kickoff');if(kb)await kb.click();await p.waitForTimeout(300);
  await p.evaluate(DRIVER);await p.evaluate(()=>{S.paused=true;
    window.__FL={glErr(){const gl=G3.R.getContext();let e,n=[];for(let i=0;i<8&&(e=gl.getError())!==gl.NO_ERROR;i++)n.push(e);return n},
      thumb(){__T3.render(1);const t=document.createElement('canvas');t.width=96;t.height=44;const g=t.getContext('2d');g.drawImage(G3.cv,0,0,96,44);return Array.from(g.getImageData(0,0,96,44).data)},
      stats(){const d=this.thumb();let m=0,v=0,n=d.length/4;for(let i=0;i<d.length;i+=4)m+=d[i]+d[i+1]+d[i+2];m/=n;for(let i=0;i<d.length;i+=4){const q=d[i]+d[i+1]+d[i+2]-m;v+=q*q}return {mean:+(m/3).toFixed(1),sd:+Math.sqrt(v/n).toFixed(1)}},
      mats(){const env=G3.env,f=env&&env.field&&env.field.material,tm=[...A3.teams.values()][0];return {turfDet:f?f.userData.t3dk.value:-1,bump:f&&f.bumpMap?f.bumpMap.image.width:0,
        body:tm?tm.mb.type:'',sheen:tm&&tm.mb.sheen?+tm.mb.sheen.toFixed(2):0,rough:tm&&tm.mb.roughnessMap?tm.mb.roughnessMap===G3L.rough:false,helmMetal:tm?!!tm.mh.metalnessMap:false,helmEnv:tm&&tm.mh.envMap?tm.mh.envMap===G3L.env:false}}}});
  const off=()=>p.evaluate(()=>__T3.until(()=>S.phase==='presnap'&&uOff()&&__T3.vis('#call')&&S.down<4,900,true));
  if(!await off())throw new Error('never reached an offensive snap');
  await p.evaluate(()=>{const pl=PLAYBOOK.find(x=>x.cat==='pass'&&!x.special);pickPlay(pl);S.slot='Noon';S.wx='Clear';G3T.snap=1});
  const frame=async(look,tag)=>{const o=await p.evaluate(l=>{g3Look(l);G3T.snap=1;__T3.render(6);const st=g3lStats(),s=__FL.stats(),e=__FL.glErr();return {st,s,e,m:__FL.mats(),q:g3Stats(),stage:G3.env.stage}},look);
    await p.screenshot({path:path.join(OUT,tag+'-'+look+'.png')});return o};
  const thumbs={};
  for(const [tag,prep] of [['day',()=>{S.slot='Noon';S.wx='Clear'}],['night',()=>{S.slot='Primetime';S.wx='Clear'}],['snow',()=>{S.slot='Noon';S.wx='Snow'}]]){
    await p.evaluate(prep);const res={};
    for(const l of ['bc','real']){const o=await frame(l,tag);res[l]=o;thumbs[tag+l]=await p.evaluate(()=>__FL.thumb());
      console.log(tag,l,JSON.stringify({st:o.st,s:o.s,e:o.e,m:o.m,stage:o.stage,calls:o.q.calls,shadow:o.q.shadow}));
      ok(!o.e.length,`${tag} ${l}: no WebGL error ${JSON.stringify(o.e)}`);ok(o.s.sd>6,`${tag} ${l}: canvas not blank ${JSON.stringify(o.s)}`);
      if(tag==='night')ok(o.stage==='night',`${tag} ${l}: night light stage (${o.stage})`)}
    const a=thumbs[tag+'bc'],c=thumbs[tag+'real'];let dsum=0;for(let i=0;i<a.length;i+=4)dsum+=Math.abs(a[i]-c[i])+Math.abs(a[i+1]-c[i+1])+Math.abs(a[i+2]-c[i+2]);const diff=dsum/(a.length/4*3);
    ok(diff>4,`${tag}: Realistic differs from Broadcast (mean abs diff ${diff.toFixed(1)} / 255)`);
    const R=res.real,B=res.bc;
    ok(R.st.filmic&&B.st.tm===THREE_ACES&&R.st.grade==='real'&&B.st.grade==='bc'&&R.st.ex!==B.st.ex,`${tag}: filmic tone mapping with the Realistic grade and exposure (${JSON.stringify([R.st.tm,R.st.grade,R.st.ex])} vs ${JSON.stringify([B.st.tm,B.st.grade,B.st.ex])})`);
    ok(R.st.env&&!B.st.env,`${tag}: sky light (PMREM environment) only in Realistic`);
    ok(R.st.contact>0&&B.st.contact===0,`${tag}: contact shadows ${R.st.contact} / ${B.st.contact}`);
    ok(R.st.shadow&&B.st.shadow&&R.st.shadow.half[0]*R.st.shadow.half[1]<B.st.shadow.half[0]*B.st.shadow.half[1],`${tag}: Realistic's shadow box is tighter ${JSON.stringify(R.st.shadow.half)} vs ${JSON.stringify(B.st.shadow.half)}`);
    ok(R.m.turfDet>0&&R.m.bump>=1024&&B.m.turfDet===0,`${tag}: grass detail on the turf ${JSON.stringify([R.m.turfDet,R.m.bump,B.m.turfDet])}`);
    ok(R.m.body==='MeshPhysicalMaterial'&&R.m.sheen>0&&R.m.rough&&R.m.helmMetal&&R.m.helmEnv,`${tag}: Realistic athletes (cloth sheen, roughness, metal facemask, sky reflections) ${JSON.stringify(R.m)}`);
    ok(!B.m.helmMetal&&!B.m.rough,`${tag}: Broadcast athletes keep their materials ${JSON.stringify(B.m)}`)}
  /* 4. frame time, the same presnap frame in both looks (Balanced, pinned) */
  {await p.evaluate(()=>{S.slot='Noon';S.wx='Clear';G3T.snap=1});
    /* each sample: the frame is stepped and drawn, then drawn again through 08v's passes with gl.finish round every pass
       (g3qProfile): timing a whole frame with one finish either side reads near zero in headless Chromium */
    const ft=await p.evaluate(()=>{const out={};let calls=1e9;
      for(const q of ['perf','bal','ultra']){g3Quality(q,{hold:true});const T={bc:[],real:[]};
        for(const l of ['bc','real','bc','real']){g3Look(l);G3.cover=false;__T3.render(4);const a=[];
          for(let i=0;i<5;i++){G3.cover=false;__T3.render(1);const pr=g3qProfile()||{};calls=Math.min(calls,G3.R.info.render.calls);a.push(Object.values(pr).reduce((x,y)=>x+y,0))}
          a.sort((x,y)=>x-y);T[l].push(a[2])}
        const bc=Math.min(...T.bc),re=Math.min(...T.real);out[q]={bc:+bc.toFixed(1),real:+re.toFixed(1),ratio:+(re/bc).toFixed(2)}}
      g3Quality('bal');return {out,calls}});   // back to the dynasty's preset (Balanced, adaptive)
    console.log('frame time (software WebGL, ms per frame through the passes):',JSON.stringify(ft));
    ok(ft.calls>40,`frame time: every timed frame really drew the scene (min ${ft.calls} draw calls)`);
    for(const q of ['perf','bal','ultra']){const f=ft.out[q];ok(f&&f.bc>0&&f.ratio<=FT_BUDGET,`frame time ${q}: Realistic ${f.real} ms vs Broadcast ${f.bc} ms = ×${f.ratio} (budget ×${FT_BUDGET})`)}}
  /* 5. replay depth of field (Realistic, Balanced) */
  await p.evaluate(()=>{g3Look('real');S.slot='Noon';S.wx='Clear';G3T.snap=1});
  const rp=await p.evaluate(async()=>{const pl=PLAYBOOK.find(x=>x.cat==='run'&&!x.special);pickPlay(pl);startPlay(S.pc);await __T3.until(()=>S.phase==='dead',14,true);if(!REC.length||S.phase!=='dead')return {skip:S.phase};
    S.rpOK=true;startReplay();if(!RP)return {skip:"no replay"};RP.t=Math.max(0,REC.length-14);updateReplay(0);__T3.render(4);const on={df:GQPP.df.enabled,depth:!!GQPP.rt.depthTexture,mode:G3.mode,e:__FL.glErr(),s:__FL.stats()};
    endReplay();__T3.render(2);return {on,after:{df:GQPP.df.enabled,depth:!!GQPP.rt.depthTexture},e:__FL.glErr()}});
  console.log('replay',JSON.stringify(rp));
  if(rp.skip)fail('replay: no dead ball to replay ('+rp.skip+')');
  else{ok(rp.on.df&&rp.on.depth&&rp.on.mode==='cine'&&!rp.on.e.length&&rp.on.s.sd>6,'replay: depth of field on '+JSON.stringify(rp.on));await p.evaluate(()=>{});ok(!rp.after.df&&!rp.after.depth&&!rp.e.length,'after the replay: depth of field off, depth target freed '+JSON.stringify(rp.after))}
  ok(!(await p.evaluate(()=>__FL.glErr())).length,'no WebGL error at the end');
}catch(e){errs.push('SCRIPT '+e.message)}
const bad=errs.filter(e=>!/^ok /.test(e));console.log('frames in',OUT);console.log('ERRORS',bad.length?bad.slice(0,15):'none');await b.close();process.exit(bad.length?1:0)})();
const THREE_AGX=6,THREE_ACES=4;
