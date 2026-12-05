/* Fight songs: imports the fight-songs file through the real UI (Settings › Rosters & data), checks matching and the
   Settings › Fight songs card, then in a live game fires a touchdown for a public-domain team (synth band), a team with
   no melody (original generic march), a team with an uploaded recording (decoded WAV), the final whistle, mute and Off.
   The band (v8): a copy of the file gets a made-up "band"/"bandNick" for TEAM and loses them for one other school; checks
   the import preview, the Settings › Fight songs list, the team page, the chip when the band strikes up (opening kickoff,
   touchdown) and, on a real WebGL page, the halftime band show's lower third and the team entrance, with the generic
   "<School> Marching Band" fallback for a school the file gives no band (and for an old file without the fields).
   NODE_PATH=$(npm root -g) node tools/qa/fightsongs.js [fight-songs.json] [web/index.html] [TEAM]                 */
const Q=require('./_boot');const fs=require('fs');const os=require('os');const path=require('path');
const FILE=process.argv[2]||'/home/claude/packs/gridiron-live-2026-fight-songs.json',PAGE=process.argv[3]||'web/index.html',TEAM=process.argv[4]||'MICH';
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'glfs-'));
/* a 1.5 s 440 Hz WAV for the upload test */
function wav(){const sr=8000,n=sr*1.5,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i/sr*2*Math.PI*440)*9000),44+i*2);
  const f=path.join(TMP,'my-song.wav');fs.writeFileSync(f,b);return f}
/* the test copy: a made-up band for TEAM, none for the next school in the file (the fallback) */
const BAND='The QA Test Marching Band',NICK='The Loudest Band in the Suite';
const PK=JSON.parse(fs.readFileSync(FILE,'utf8'));const mine=PK.songs.find(e=>e.team===TEAM),plain=PK.songs.find(e=>e.team!==TEAM&&e.team!=='KENN');
if(!mine||!plain){console.log('FAIL test copy: no entry for',TEAM);process.exit(1)}
mine.band=BAND;mine.bandNick=NICK;delete plain.band;delete plain.bandNick;
const BFILE=path.join(TMP,'fight-songs-band.json'),TXT=JSON.stringify(PK);fs.writeFileSync(BFILE,TXT);
(async()=>{const b=await Q.launch();const errs=[];const p=await Q.newPage(b,844,390,errs);const out={};let fail=0;const ok=(k,v,good)=>{out[k]=v;if(!good){fail++;console.log('FAIL',k,JSON.stringify(v))}};
await p.goto(Q.pageURL(PAGE));await Q.startDynasty(p,TEAM);
await p.evaluate(()=>{LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.defMode='sim'});
/* every broadcast chip is logged (the band's chip at the opening kickoff comes and goes inside the kickoff loop) */
await p.evaluate(()=>{window.__chips=[];const c0=BC.chip;BC.chip=function(...a){window.__chips.push(a.slice(0,4));return c0.apply(this,a)}});
/* import through Settings › Rosters & data */
await p.evaluate(()=>{showHub('settings');document.querySelector('#sx-impRosters').click()});await p.waitForSelector('#riFile',{state:'attached'});
await p.setInputFiles('#riFile',BFILE);await p.waitForSelector('#riGo',{timeout:30000});
const prev=await p.evaluate(()=>document.querySelector('.ri-prev').innerText.replace(/\s+/g,' '));ok('preview',prev,/Fight songs 13\d\/138/i.test(prev)&&/With a melody 1\d/i.test(prev)&&/Band names [1-9]/i.test(prev));
await p.click('#riGo');await p.waitForFunction(()=>document.querySelector('#modal').hidden,null,{timeout:30000});await p.waitForTimeout(200);
const lib=await p.evaluate(t=>{const u=LG.teams.find(x=>x.abbr===t);const e=fsFor(u);return {saved:fsLib().length,kvKB:Math.round((KV.get('gl.fs')||'').length/1024),title:e&&e.title,melody:!!(e&&e.melody),
  card:!!document.querySelector('#sx-fightSongs')&&!!document.querySelector('#sx-fsManage'),pack:LG.pack||null,
  matched:LG.teams.filter(x=>fsFor(x)).length,withMel:LG.teams.filter(x=>fsFor(x)&&fsFor(x).melody).length}},TEAM);
ok('library',lib,lib.saved===138&&lib.melody&&lib.card&&!lib.pack&&lib.matched>=130);
/* the band: kept from the file; the school without one falls back to the game's own team data */
const PL=await p.evaluate(k=>{const x=LG.teams.find(t=>fsFor(t)&&fsFor(t).team===k);return x?x.id:null},plain.team);
const band=await p.evaluate(([t,id])=>{const u=LG.teams.find(x=>x.abbr===t),o=T(id);return {mine:fsBand(u),text:fsBandText(u),plain:fsBand(o),city:o.city,
  /* an old file (no band fields) still imports, and the band falls back */
  old:(()=>{const l=fsClean(fsLib().map(e=>{const c={...e};delete c.band;delete c.bandNick;return c}));return {n:l.length,band:l.filter(e=>'band' in e||'bandNick' in e).length,prev:fsPreview(LG,{format:'gridiron-live-fight-songs',version:1,songs:l})}})(),
  junk:fsClean([{team:'ZZ',title:'X',band:{x:1},bandNick:'   '},{team:'ZY',title:'Y',band:'  A   long\n band  '}]).map(e=>[e.band,e.bandNick])}},[TEAM,PL]);
ok('band kept + fallback',band,band.mine.name===BAND&&band.mine.nick===NICK&&band.mine.real&&band.text.includes(NICK)&&!band.plain.real&&band.plain.name===band.city+' Marching Band'
  &&band.old.n===138&&band.old.band===0&&band.old.prev.teams>=130&&band.old.prev.band===0&&band.junk[0][0]===undefined&&band.junk[0][1]===undefined&&band.junk[1][0]==='A long band');
/* merged into a roster pack: the importer accepts it and counts the songs */
const merged=await p.evaluate(t=>{const pk={format:'gridiron-live-pack',version:2,teams:[{school:'Alabama',abbr:'ALA'}],fightSongs:JSON.parse(t).songs};const pv=packPreview(LG,pk);return {fs:pv.fs&&pv.fs.teams,fsOnly:pv.fsOnly,band:pv.fs&&pv.fs.band}},TXT);
ok('merged preview',merged,merged.fs>=130&&!merged.fsOnly&&merged.band>=1);
/* the team page names the band (the fallback for the school without one) */
const tp=await p.evaluate(([t,id])=>{const u=LG.teams.find(x=>x.abbr===t),rd=x=>{openTeamPage(x.id);const s=(document.querySelector('#modal .tp-band')||{}).textContent||'';closeModal();return s};return {mine:rd(u),plain:rd(T(id)),city:T(id).city}},[TEAM,PL]);
ok('team page band',tp,tp.mine===`Band: ${BAND} · “${NICK}”`&&tp.plain===`Band: ${tp.city} Marching Band`);
/* Settings › Fight songs: the band next to each title */
await p.evaluate(()=>{showHub('settings');document.querySelector('#sx-fsManage').click()});await p.waitForSelector('#fsList');
const row=(id)=>p.evaluate(id=>{const t=T(id),q=document.querySelector('#fsQ');q.value=t.city;q.dispatchEvent(new Event('input'));const r=document.querySelector(`[data-fsrow="${id}"]`);return r?r.textContent.replace(/\s+/g,' ').trim():null},id);
const myId=await p.evaluate(t=>LG.teams.find(x=>x.abbr===t).id,TEAM),SONG=await p.evaluate(ids=>ids.map(id=>fsSongName(T(id))),[myId,PL]);
const lst={mine:await row(myId),plain:await row(PL),bySearch:await p.evaluate(b=>{const q=document.querySelector('#fsQ');q.value=b;q.dispatchEvent(new Event('input'));return document.querySelectorAll('#fsList [data-fsrow]').length},BAND)};
ok('settings list band',lst,lst.mine&&lst.mine.includes(SONG[0]+(mine.year?' ('+mine.year+')':'')+' · '+BAND)&&lst.mine.includes(BAND)&&lst.plain&&lst.plain.includes(band.city+' Marching Band')&&lst.bySearch===1);
/* the user's own fight song for a school the file lacks: Team sounds › the team › Fight song › Add (soundimport.js covers the rest) */
const W=wav();
const upTeam=await p.evaluate(()=>{const t=LG.teams.find(x=>x.abbr==='KENN')||LG.teams.find(x=>!fsFor(x)&&x.id!==LG.user);document.querySelector('#fsQ').value=t.city;document.querySelector('#fsQ').dispatchEvent(new Event('input'));document.querySelector(`[data-fst="${t.id}"]`).click();return t.id});
await p.waitForSelector('[data-sxadd="fight"]',{state:'attached'});await p.setInputFiles('[data-sxadd="fight"]',W);await p.waitForSelector('#sxWave',{timeout:15000});
const up=await p.evaluate(id=>{const t=T(id);return {has:fsHasAudio(t),status:fsStatus(t),n:sxAll(t).length}},upTeam);ok('upload',up,up.has&&up.status==='Your fight song'&&up.n===1);
await p.evaluate(()=>{closeModal();showHub('home')});
/* a live game */
await Q.toUserGame(p);
const phase=await p.evaluate(async()=>{const vis=s=>{const e=document.querySelector(s);return e&&!e.hidden};
  for(let n=0;n<400&&!['kick','live','presnap'].includes(S.phase);n++){if(vis('#studio')&&document.querySelector('#studioGo'))document.querySelector('#studioGo').click();
    if(vis('#opt')){const bs=[...document.querySelectorAll('#optRow button')];if(bs[0])bs[0].click()}const k=document.querySelector('#kickoff');if(k&&k.offsetParent)k.click();await new Promise(r=>setTimeout(r,50))}
  const h=hostT(),want=fsFor(h)||fsHasAudio(h)?fsBand(h).name:null;
  return {phase:S.phase,intro:FS.cur?{kind:FS.cur.kind,mode:FS.cur.mode,team:FS.cur.team.abbr}:null,host:h.abbr,neutral:S.neutral,want,chip:(window.__chips||[]).find(c=>c[3]==='band')||null,song:fsSongName(h)}});
ok('in game + opening-kickoff intro',phase,phase.phase!=='hub'&&(phase.neutral||phase.intro&&phase.intro.mode==='intro'&&phase.intro.team===phase.host));
ok('kickoff band chip',phase,phase.neutral||!phase.want||phase.chip&&phase.chip[0]===phase.want&&phase.chip[2]===phase.song);
const probe=async(fn,arg,wait)=>{await p.evaluate(fn,arg);await p.waitForTimeout(wait||1700);return p.evaluate(()=>{const c=FS.cur,s=document.querySelector('#sit');return c?{kind:c.kind,mode:c.mode,song:c.song||null,team:c.team.abbr,nodes:c.src.length,ac:AC&&AC.state,t:+(AC.currentTime-c.t0).toFixed(2),
  chip:s&&s.classList.contains('band')&&s.classList.contains('on')?s.textContent:null}:null})};
await p.evaluate(()=>{ac();muted=false;LG.settings.muted=false});
const td=await probe(()=>{S.conv=false;fx('td',{team:S.home})});ok('td pd team (synth)',td,td&&td.kind==='synth'&&td.mode==='td'&&td.nodes>10&&td.team===TEAM);
ok('td band chip',td&&td.chip,!!td&&td.chip===BAND+SONG[0]);
await p.waitForTimeout(2500);const td2=await p.evaluate(()=>FS.cur&&{nodes:FS.cur.src.length,t:+(AC.currentTime-FS.cur.t0).toFixed(2)});ok('synth keeps playing',td2,td2&&td2.t>2);
const tdp=await probe(id=>{S.conv=false;fx('td',{team:T(id)})},PL);ok('td band chip fallback',tdp&&tdp.chip,!!tdp&&tdp.chip===band.city+' Marching Band'+SONG[1]);
const gen=await probe(()=>{const t=LG.teams.find(x=>x.id!==LG.user&&!fsFor(x)?.melody&&!fsHasAudio(x));fsPlay(t,'td')},null,900);ok('generic march',gen,gen&&gen.kind==='generic'&&gen.nodes>5);
const cus=await probe(id=>fsPlay(T(id),'td'),upTeam,900);ok('custom recording',cus,cus&&cus.kind==='custom'&&cus.nodes===1);
const fin=await probe(()=>{S.score=[24,17];fx('final',{won:true})},null,1300);ok('final whistle',fin,fin&&fin.mode==='win');
const mute=await probe(()=>{muted=true},null,500);ok('mute stops',mute,mute===null);
const off=await p.evaluate(()=>{muted=false;LG.settings.fightSongs=false;const r=fsPlay(S.home,'td');const riff=fsTakesFight();LG.settings.fightSongs=true;return {started:r,riffStepsAside:riff}});ok('off',off,!off.started&&!off.riffStepsAside);
/* a real touchdown through the engine path (sfx fight is skipped, the band starts) */
const real=await probe(()=>{fsStop(.01);sfx('fight');return 1},null,300);ok('old riff silent while on',real,real===null);
await p.close();
/* the halftime band show and the team entrance need real WebGL: a second page in the 3D view */
const p3=await Q.newPage(b,844,390,errs,1,{gl3d:true});await p3.goto(Q.pageURL(PAGE));await p3.waitForSelector('#slotNew-1',{timeout:20000});
await p3.evaluate(t=>fsSave(JSON.parse(t).songs),TXT);await Q.startDynasty(p3,TEAM);await p3.evaluate(()=>{LG.settings.pregame=false;LG.settings.defMode='sim'});await Q.toUserGame(p3);
const shows=await p3.evaluate(async([B,N])=>{const vis=s=>{const e=document.querySelector(s);return e&&!e.hidden};
  for(let n=0;n<300&&!(S.home&&S.phase&&S.phase!=='hub'&&typeof G3!=='undefined'&&G3.scene);n++){const k=document.querySelector('#kickoff');if(k&&k.offsetParent)k.click();if(vis('#studio')&&document.querySelector('#studioGo'))document.querySelector('#studioGo').click();await new Promise(r=>setTimeout(r,50))}
  const stop=()=>{try{if(G3.est){G3.est.cb=null;G3.est.end()}}catch(e){}try{if(CER.on)cerEnd(true)}catch(e){}};stop();
  const bh=S.neutral?S.home:hostT(),eh=S.neutral||!S.userHome?(S.neutral?S.home:hostT()):S.home;
  /* the host gets the made-up band (a school the file lacks is added) */
  const give=(t,with_)=>{const lib=fsLib().map(e=>({...e}));let e=lib.find(x=>fsFor(t)&&x.team===fsFor(t).team&&x.title===fsFor(t).title);if(!e){e={team:t.abbr,school:t.city,title:'QA song'};lib.push(e)}
    if(with_){e.band=B;e.bandNick=N}else{delete e.band;delete e.bandNick}fsSave(lib)};
  const l3=()=>{const e=document.querySelector('#cerOv .cer-l3');return e?{kick:(e.querySelector('em')||{}).textContent||'',name:(e.querySelector('b')||{}).textContent||'',sub:(e.querySelector('small')||{}).textContent||''}:null};
  const run=(fn,t)=>{stop();const ok=fn(()=>{});const r=l3();stop();return {ok,host:t.abbr,city:t.city,...(r||{})}};
  give(bh,true);if(eh!==bh)give(eh,true);
  const band=run(bandStart,bh),ent=run(entStart,eh);
  give(bh,false);if(eh!==bh)give(eh,false);
  const bandFb=run(bandStart,bh),entFb=run(entStart,eh);
  return {band,ent,bandFb,entFb}},[BAND,NICK]);
ok('halftime band lower third',shows.band,shows.band.ok&&shows.band.name===BAND&&shows.band.kick.includes('“'+NICK+'”')&&shows.band.kick.includes(shows.band.city)&&/^Halftime show · /.test(shows.band.sub));
ok('halftime band fallback',shows.bandFb,shows.bandFb.ok&&shows.bandFb.name===shows.bandFb.city+' Marching Band'&&!shows.bandFb.kick&&/^Halftime show · /.test(shows.bandFb.sub));
ok('entrance band',{ent:shows.ent,fb:shows.entFb},shows.ent.ok&&shows.ent.sub.includes('♪ '+BAND)&&shows.entFb.ok&&!shows.entFb.sub.includes('♪'));
await p3.close();
console.log('RESULTS',JSON.stringify(out,null,1));
console.log('ERRORS',errs.length?errs.slice(0,15):'none');await b.close();process.exit(errs.length||fail?1:0)})();
