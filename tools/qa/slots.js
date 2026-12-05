/* Twelve save slots, the slot manager, real player photos.
   Creates dynasties in slots 1, 7 and 12 (12 with the roster pack), renames 7 in Settings, sorts the manager by last played
   and by slot number (the choice survives a reload), reloads and loads 7 and 12. Then the headshot links on the roster and
   player sheet with a stand-in image served for the ESPN CDN (unreachable here), the generated fallback when the image
   fails, and the 'Show real player photos' setting. Then the manager's tools on slots 1, 7 and 12: rename (keeps "last
   played"), duplicate into an empty slot, back up to a file (the download is read back), delete with Keep / Delete, restore
   the automatic backup, import a save code over a used slot. Last, an old five-slot meta (no version) with saves in slots
   1, 3 and 5 is migrated on launch and opens.
   NODE_PATH=$(npm root -g) node tools/qa/slots.js [web/index.html] [shots-outdir] [pack.json]
   Exit 1 on any failed check or page error; the failures are listed on the ERRORS line.                               */
const Q=require('./_boot');const fs=require('fs');const path=require('path');
const PAGE=process.argv[2]||'web/index.html',OUT=process.argv[3]||'',PACK=process.argv[4]||'/home/claude/packs/gridiron-live-2026-rosters.json';
const HEAD=/^https:\/\/a\.espncdn\.com\/i\/headshots\/college-football\/players\/full\/(\d+)\.png$/;
(async()=>{
const b=await Q.launch();const errs=[],fails=[];let netFail=0;{const push=errs.push.bind(errs);errs.push=(...a)=>push(...a.filter(m=>{const n=/Failed to load resource: net::/.test(m);if(n)netFail++;return !n}))}
const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'ok   ':'FAIL ')+m)};
/* stand-in headshot: a drawn head-and-shoulders on a transparent 350x254 PNG (ESPN's headshot size), not a real photo */
const pg0=await b.newPage({viewport:{width:350,height:254}});
await pg0.setContent(`<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="350" height="254" viewBox="0 0 350 254"><path d="M70 254c4-58 46-86 105-86s101 28 105 86z" fill="#B8343F"/><path d="M150 170h50l-25 34z" fill="#fff"/><rect x="155" y="128" width="40" height="46" rx="14" fill="#8A5A3C"/><ellipse cx="175" cy="96" rx="40" ry="48" fill="#9C6A48"/><path d="M135 86c2-34 22-50 40-50s38 16 40 50c-10-14-24-20-40-20s-30 6-40 20z" fill="#2A1C14"/></svg></body>`);
const STAND=await pg0.screenshot({omitBackground:true});await pg0.close();
const p=await Q.newPage(b,390,844,errs);
let mode='stand',heads=[];
await p.route(/a\.espncdn\.com\/i\/headshots\//,r=>{heads.push(r.request().url());return mode==='stand'?r.fulfill({status:200,contentType:'image/png',body:STAND}):r.abort('internetdisconnected')});
await p.goto(Q.pageURL(PAGE));await p.waitForSelector('#slotNew-12',{timeout:15000});
/* the manager: rows (slot numbers in screen order), the empty tiles, the count line */
const title=async()=>p.evaluate(()=>({rows:[...document.querySelectorAll('#slotList .sm-row')].map(e=>+e.id.slice(8)),empty:[...document.querySelectorAll('.sm-empty .sm-add')].map(e=>+e.id.slice(8)),cnt:(document.querySelector('.ttl-cnt')||{}).textContent,
  sort:(document.querySelector('#slotSort [aria-pressed="true"]')||{dataset:{}}).dataset.v||null,meta:Saves.meta()}));
let t=await title();ok(!t.rows.length&&t.empty.length===12&&t.empty.join()==='1,2,3,4,5,6,7,8,9,10,11,12'&&/0 of 12/.test(t.cnt),`fresh title: twelve empty slots (${t.empty.length} tiles, "${t.cnt}")`);
/* a new dynasty in slot n coaching abbr, landing on the hub */
const start=async(n,abbr)=>{await p.click('#slotNew-'+n);await p.waitForTimeout(150);
  await p.evaluate(a=>{const t=SETUP.L.teams.find(t=>t.abbr===a)||SETUP.L.teams[0];openTeamDetail(t.id)},abbr);await p.waitForTimeout(150);await p.click('#coachHere');await p.waitForTimeout(300);
  await p.evaluate(()=>{for(let i=0;i<5;i++){const m=document.querySelector('#modal');if(m&&!m.hidden){const o=document.querySelector('#evo-0');if(o)o.click();const x=document.querySelector('#evX');if(x)x.click();else closeModal()}}});
  return p.evaluate(()=>({slot:SLOT,abbr:T(LG.user).abbr}))};
const toTitle=async()=>{await p.evaluate(()=>{closeModal();showHub('settings')});await p.click('#toSlots');await p.waitForSelector('.sm-bar')};
const open=async n=>{const e=await p.evaluate(n=>document.querySelector('#slotMore-'+n).getAttribute('aria-expanded'),n);if(e!=='true')await p.click('#slotMore-'+n);await p.waitForTimeout(80)};
let r=await start(1,'UGA');ok(r.slot===1&&r.abbr==='UGA','dynasty in slot 1 (UGA)');
await toTitle();
r=await start(7,'TEX');ok(r.slot===7&&r.abbr==='TEX','dynasty in slot 7 (TEX)');
await p.evaluate(()=>showHub('settings'));await p.fill('#dynRename','Slot Seven Saga');await p.dispatchEvent('#dynRename','change');
await p.evaluate(()=>{showHub('home');const b=document.querySelector('#advWeek');if(b)b.click()});await p.waitForTimeout(300);
const s7=await p.evaluate(()=>{closeModal();saveNow(true);return {name:LG.name,week:LG.week,season:LG.season}});ok(s7.name==='Slot Seven Saga','slot 7 renamed in Settings');
await toTitle();
/* slot 12: roster pack saved for new dynasties, so the league starts with the imported (ESPN id) players */
await p.evaluate(t=>packSave(JSON.parse(t)),fs.readFileSync(PACK,'utf8'));
r=await start(12,'ALA');ok(r.slot===12&&r.abbr==='ALA','dynasty in slot 12 (ALA, imported rosters)');
const ids12=await p.evaluate(()=>{const u=T(LG.user);return {n:u.roster.length,ids:u.roster.filter(p=>/^\d+$/.test(p.espnId||'')).length,all:LG.teams.reduce((s,t)=>s+t.roster.filter(p=>p.espnId).length,0)}});
ok(ids12.ids>=ids12.n*.9,`imported players keep ESPN ids (${ids12.ids}/${ids12.n} on ALA, ${ids12.all} league-wide)`);
await p.evaluate(()=>{saveNow(true);LG.credits+=1;saveNow(true)});   // second save backs up the first
await toTitle();
t=await title();ok(t.rows.join()==='12,7,1'&&t.empty.length===9&&!t.empty.some(n=>[1,7,12].includes(n))&&/3 of 12/.test(t.cnt)&&t.sort==='recent',`title after creating: rows ${t.rows} by last played, ${t.empty.length} empty tiles, "${t.cnt}"`);
const keys12=await p.evaluate(()=>({slot:!!KV.get('gl3.slot12'),bakt:!!KV.get('gl3.bakt12'),meta:!!Saves.meta().slots[12],v:Saves.meta().v}));
ok(keys12.slot&&keys12.bakt&&keys12.meta&&keys12.v===2,`slot 12 keys: gl3.slot12, gl3.bakt12, meta.slots[12], meta v${keys12.v}`);
const raw1=await p.evaluate(()=>KV.get('gl3.slot1'));
await p.click('#slotSort button[data-v="slot"]');await p.waitForTimeout(100);
t=await title();ok(t.rows.join()==='1,7,12'&&t.sort==='slot'&&t.meta.sort==='slot','sort by slot number: 1, 7, 12');
/* reload the page: the sort and the three dynasties are still there */
await p.reload();await p.waitForSelector('#slotGo-12',{timeout:15000});
t=await title();ok(t.rows.join()==='1,7,12'&&t.sort==='slot','after reload: rows 1, 7, 12, still sorted by slot');
if(OUT){fs.mkdirSync(OUT,{recursive:true});await p.waitForTimeout(2600);/* the splash covers the first 2.2 s */await p.screenshot({path:path.join(OUT,'P-title.png')});
  await open(7);await p.evaluate(()=>{const s=document.querySelector('#setup .scroll');s.scrollTop=s.scrollHeight});await p.waitForTimeout(200);await p.screenshot({path:path.join(OUT,'P-title-end.png')});
  await p.setViewportSize({width:844,height:390});await p.evaluate(()=>{const s=document.querySelector('#setup .scroll');s.scrollTop=0});await p.waitForTimeout(300);await p.screenshot({path:path.join(OUT,'L-title.png')});
  await p.evaluate(()=>{const s=document.querySelector('#setup .scroll');s.scrollTop=s.scrollHeight});await p.waitForTimeout(200);await p.screenshot({path:path.join(OUT,'L-title-end.png')});await p.setViewportSize({width:390,height:844});
  await p.click('#slotMore-7');await p.waitForTimeout(80)}
await p.click('#slotGo-7');await p.waitForTimeout(300);
let L=await p.evaluate(()=>({slot:SLOT,name:LG.name,abbr:T(LG.user).abbr,week:LG.week,season:LG.season}));
ok(L.slot===7&&L.name==='Slot Seven Saga'&&L.abbr==='TEX'&&L.week===s7.week,`slot 7 loads after reload (${JSON.stringify(L)})`);
await toTitle();await p.click('#slotGo-12');await p.waitForTimeout(300);
L=await p.evaluate(()=>({slot:SLOT,abbr:T(LG.user).abbr,ids:T(LG.user).roster.filter(p=>p.espnId).length}));
ok(L.slot===12&&L.abbr==='ALA'&&L.ids===ids12.ids,`slot 12 loads after reload with ESPN ids intact (${L.ids})`);
const [code1,name1]=await p.evaluate(()=>{const L=Saves.load(1);return [Saves.exportCode(L),L.name]});


/* photos: roster rows and the player sheet, stand-in image first */
await p.evaluate(()=>showHub('team'));await p.waitForTimeout(900);
const ros=await p.evaluate(()=>{const im=[...document.querySelectorAll('#hub .rrow .pph img')];return {rows:document.querySelectorAll('#hub .rrow').length,av:document.querySelectorAll('#hub .rrow .pph').length,img:im.length,
  src:im[0]&&im[0].src,lazy:im.every(i=>i.loading==='lazy'),ref:im.every(i=>i.referrerPolicy==='no-referrer'),cors:im.some(i=>i.hasAttribute('crossorigin')),ok:document.querySelectorAll('#hub .rrow .pph.ok').length}});
ok(ros.av===ros.rows&&ros.img>=ros.rows*.9,`roster: ${ros.av} avatars on ${ros.rows} rows, ${ros.img} headshot links`);
ok(HEAD.test(ros.src||'')&&ros.lazy&&ros.ref&&!ros.cors,`headshot <img>: ESPN URL, loading=lazy, no-referrer, no crossorigin (${ros.src})`);
ok(ros.ok>0,`stand-in headshots loaded on the visible rows (${ros.ok})`);
if(OUT){await p.evaluate(()=>{const r=document.querySelector('#hub .rrow');r&&r.scrollIntoView({block:'center'})});await p.waitForTimeout(300);await p.screenshot({path:path.join(OUT,'P-roster.png')})}
const qb=await p.evaluate(()=>{const u=T(LG.user),q=depth(u,'QB')[0];return {id:q.id,eid:q.espnId,name:fullName(q)}});
await p.evaluate(id=>openPlayer(id),qb.id);await p.waitForFunction(()=>document.querySelector('#modal .pl-hd .pph.ok'),null,{timeout:5000}).catch(()=>{});
const sh=await p.evaluate(()=>{const e=document.querySelector('#modal .pl-hd .pph');return e&&{ok:e.classList.contains('ok'),src:(e.querySelector('img')||{}).src}});
ok(sh&&sh.ok&&sh.src.endsWith('/'+qb.eid+'.png'),`player sheet shows ${qb.name}'s headshot (${sh&&sh.src})`);
if(OUT){await p.waitForTimeout(300);await p.screenshot({path:path.join(OUT,'P-player-photo.png')})}
/* image fails (offline / no headshot): the generated avatar stays */
mode='fail';await p.evaluate(()=>closeModal());
/* a player whose headshot was never requested (the browser would answer a requested one from its cache) */
const wr=await p.evaluate(seen=>{const u=T(LG.user),w=u.roster.slice().reverse().find(p=>p.espnId&&!seen.some(s=>s.endsWith('/'+p.espnId+'.png')));return {id:w.id,name:fullName(w)}},heads);
await p.evaluate(id=>openPlayer(id),wr.id);await p.waitForFunction(()=>{const e=document.querySelector('#modal .pl-hd .pph');return e&&!e.querySelector('img')},null,{timeout:5000}).catch(()=>{});
const fb=await p.evaluate(()=>{const e=document.querySelector('#modal .pl-hd .pph');return e&&{img:!!e.querySelector('img'),ok:e.classList.contains('ok'),num:(e.querySelector('.pph-n')||{}).textContent,sil:getComputedStyle(e.querySelector('.pph-sil')).display}});
ok(fb&&!fb.img&&!fb.ok&&fb.num!==''&&fb.sil!=='none',`failed headshot falls back to the avatar (#${fb&&fb.num})`);
if(OUT){await p.waitForTimeout(200);await p.screenshot({path:path.join(OUT,'P-player-fallback.png')})}
/* generated player (no ESPN id): avatar only, no request */
const gen=await p.evaluate(()=>{const g=genPlayer('RB',3);g.num=27;return photoHTML(g,40,'',T(LG.user))});ok(!/<img/.test(gen)&&/pph-n">27</.test(gen),'generated player gets the number avatar, no image link');
/* setting off: no links at all */
const off=await p.evaluate(()=>{LG.settings.showPhotos=false;const q=depth(T(LG.user),'QB')[0],h=photoHTML(q,40,'',T(LG.user)),u=playerPhoto(q);LG.settings.showPhotos=true;return {h,u}});
ok(!/<img/.test(off.h)&&off.u==='','"Show real player photos" off: no headshot links');
const setRow=await p.evaluate(()=>{closeModal();showHub('settings');const e=document.querySelector('#sx-showPhotos');return e&&e.closest('.card').querySelector('.h2').textContent});
ok(setRow==='Rosters & data','setting sits in the Rosters & data card');
/* lower third, studio top performers and awards use the same links */
const misc=await p.evaluate(()=>{const u=T(LG.user),q=depth(u,'QB')[0],el=document.querySelector('#lower');BC.lowerNum(el,q,q.num);const lo=el.querySelector('.num img');
  const a=seasonAwards(LG),x=a.tro[0];return {lower:lo&&lo.src,lowerNum:el.querySelector('.num span').textContent,tro:x&&x.e,award:awardsHTML({season:LG.season,...a,allAm:a.aa1,heisman:null,coy:LG.user}).match(/headshots[^"]+/g)?.length||0}});
ok(HEAD.test(misc.lower||'')&&misc.lowerNum!=='','lower third gets the headshot over the number');ok(misc.tro>0&&misc.award>20,`award entries carry the ESPN id (e=${misc.tro}); awards screen links ${misc.award} photos`);
if(OUT){mode='stand';await p.evaluate(()=>{const a=seasonAwards(LG),u=T(LG.user),q=depth(u,'QB')[0];
    const h={season:LG.season,pid:q.id,name:fullName(q),pos:q.pos,team:u.id,line:statLine(q),e:+q.espnId,finalists:heismanTop(LG,4).map(x=>({pid:x.p.id,name:fullName(x.p),team:x.t.id,pos:x.p.pos,pts:1200,e:+x.p.espnId||undefined}))};
    openModal(awardsHTML({season:LG.season,...a,allAm:a.aa1,heisman:h,coy:LG.user})+'<button class="btn light wide" id="awX">Done</button>',true)});
  await p.waitForTimeout(900);await p.screenshot({path:path.join(OUT,'P-awards.png')});await p.evaluate(()=>closeModal());mode='fail'}

/* ---------- the manager's tools on slots 1, 7 and 12 ---------- */
await p.evaluate(()=>{closeModal();saveNow(true);showSlots()});await p.waitForSelector('#slotMore-1');
const meta0=await p.evaluate(()=>Saves.meta());
/* rename slot 1 without opening it: the save and the card change, "last played" and the last-played slot do not */
await open(1);await p.click('#slotRen-1');await p.fill('#slotRenI-1','Between the Hedges');await p.click('#slotRenGo-1');await p.waitForFunction(()=>Saves.meta().slots[1].name==='Between the Hedges',null,{timeout:5000}).catch(()=>{});
let x=await p.evaluate(()=>{const m=Saves.meta(),L=Saves.load(1);return {name:m.slots[1].name,upd:m.slots[1].updated,last:m.last,L:L&&L.name,abbr:L&&L.teams[L.user].abbr,row:(document.querySelector('#slotRow-1 .sm-id')||{}).textContent||''}});
ok(x.name==='Between the Hedges'&&x.L==='Between the Hedges'&&x.abbr==='UGA',`slot 1 renamed from the manager (card "${x.name}", save "${x.L}")`);
ok(x.upd===meta0.slots[1].updated&&x.last===meta0.last,`rename keeps "last played" and the last-played slot (${x.last})`);
/* duplicate slot 12 into slot 2 (picked from the empty slots) */
await open(12);await p.click('#slotDup-12');
const dupOpts=await p.evaluate(()=>[...document.querySelectorAll('#slotDupS-12 button')].map(b=>+b.dataset.v));
ok(dupOpts.length===9&&!dupOpts.some(n=>[1,7,12].includes(n)),`duplicate offers only the empty slots (${dupOpts})`);
const raw12=await p.evaluate(()=>KV.get('gl3.slot12'));
await p.click('#slotDupS-12 button[data-v="2"]');await p.click('#slotDupGo-12');await p.waitForFunction(()=>!!Saves.meta().slots[2],null,{timeout:5000}).catch(()=>{});
x=await p.evaluate(()=>{const m=Saves.meta(),L=Saves.load(2);return {abbr:m.slots[2]&&m.slots[2].abbr,name:m.slots[2]&&m.slots[2].name,L:L&&L.name,ids:L&&L.teams[L.user].roster.filter(p=>p.espnId).length,raw12:KV.get('gl3.slot12'),rows:[...document.querySelectorAll('#slotList .sm-row')].map(e=>+e.id.slice(8))}});
ok(x.abbr==='ALA'&&/\(copy\)$/.test(x.name||'')&&x.L===x.name&&x.ids===ids12.ids,`slot 12 duplicated into slot 2 ("${x.name}", ${x.ids} ESPN ids)`);
ok(x.raw12===raw12&&x.rows.includes(2),`the original slot 12 is untouched and slot 2 joins the list (${x.rows})`);
/* back up slot 7 to a file: the download is a one-slot backup */
await open(7);
const [dl]=await Promise.all([p.waitForEvent('download',{timeout:8000}).catch(()=>null),p.click('#slotExp-7')]);
let bk=null;if(dl){try{const f=await dl.path();bk=JSON.parse(fs.readFileSync(f,'utf8'));bk.file=dl.suggestedFilename()}catch(e){bk={err:e.message}}}
ok(bk&&bk.format==='gridiron-live-backup'&&bk.slots&&bk.slots.length===1&&bk.slots[0].slot===7&&bk.slots[0].meta.abbr==='TEX'&&/^GridironLive-TEX-\d{4}-\d{4}-\d\d-\d\d\.json$/.test(bk.file),`back up slot 7: ${bk&&bk.file} (${bk&&bk.slots&&bk.slots.map(s=>s.slot+':'+s.meta.abbr)})`);
/* delete slot 7: Keep first, then Delete */
await open(7);await p.click('#slotDel-7');await p.click('#slotNo-7');
ok(await p.evaluate(()=>!!Saves.meta().slots[7]&&!!KV.get('gl3.slot7')),'Delete › Keep leaves slot 7 alone');
await p.click('#slotDel-7');ok(await p.evaluate(()=>!document.querySelector('#slotConf-7').hidden),'Delete asks for confirmation');
await p.click('#slotYes-7');await p.waitForTimeout(200);
const del=await p.evaluate(()=>({meta:Saves.meta().slots[7]||null,raw:KV.get('gl3.slot7'),bak:KV.get('gl3.bak7'),tile:!!document.querySelector('#slotNew-7'),row:!!document.querySelector('#slotRow-7')}));
ok(!del.meta&&!del.raw&&!del.bak&&del.tile&&!del.row,'slot 7 deleted (save, backup and card); its tile is back');
/* the automatic backup of slot 12 */
await open(12);ok(!!(await p.$('#slotBak-12')),'slot 12 offers its backup');
await p.click('#slotBak-12');await p.click('#bakYes');await p.waitForTimeout(300);
ok(await p.evaluate(()=>{const L=Saves.load(12);return !!L&&L.teams[L.user].abbr==='ALA'}),'slot 12 backup restored and loads');
/* a save code over a used slot: the picker shows twelve slots and warns before replacing */
await p.click('#importCode');await p.fill('#codeIn',code1);
const pick=await p.evaluate(()=>({n:document.querySelectorAll('#codeSlot button').length,first:+(document.querySelector('#codeSlot [aria-pressed="true"]')||{dataset:{}}).dataset.v}));
ok(pick.n===12&&pick.first===3,`import picker: ${pick.n} slots, first empty (${pick.first}) picked`);
await p.click('#codeSlot button[data-v="12"]');
const to=await p.evaluate(()=>document.querySelector('#codeTo').textContent);ok(/Replaces slot 12/.test(to),`import picker warns before replacing slot 12 ("${to}")`);
await p.click('#codeGo');await p.waitForTimeout(400);
L=await p.evaluate(()=>{const L=Saves.load(12);return L&&{abbr:L.teams[L.user].abbr,name:L.name,meta:Saves.meta().slots[12].abbr}});
ok(L&&L.abbr==='UGA'&&L.meta==='UGA'&&L.name===name1,`slot 1's save code imported into slot 12 (${JSON.stringify(L)})`);
if(OUT){await open(2);await p.waitForTimeout(200);await p.screenshot({path:path.join(OUT,'P-manager-open.png')})}

/* ---------- an old five-slot meta (no version) migrates on launch ---------- */
await p.evaluate(()=>{const raw=KV.get('gl3.slot1'),r2=KV.get('gl3.slot2'),m=Saves.meta(),old={slots:{},last:3};
  for(const n of SLOTS)for(const k of ['gl3.slot','gl3.live','gl3.bak','gl3.bakt'])KV.set(k+n,null);
  KV.set('gl3.slot1',raw);KV.set('gl3.slot3',r2);KV.set('gl3.slot5',raw);
  const c=(s,o)=>{const x=Object.assign({},s,o);delete x.city;delete x.nick;delete x.logo;return x};
  old.slots[1]=c(m.slots[1]);old.slots[3]=c(m.slots[2],{name:'Old Three'});old.slots[5]=c(m.slots[1],{name:'Old Five'});old.slots[9]=null;
  KV.set('gl3.meta',JSON.stringify(old))});
await p.reload();await p.waitForSelector('#slotGo-3',{timeout:15000});
t=await title();
ok(t.meta.v===2&&t.meta.last===3&&Object.keys(t.meta.slots).join()==='1,3,5'&&t.rows.length===3&&t.empty.length===9&&/3 of 12/.test(t.cnt),`old meta migrated: v${t.meta.v}, slots ${Object.keys(t.meta.slots)}, last ${t.meta.last}, ${t.empty.length} empty tiles, "${t.cnt}"`);
const stored=await p.evaluate(()=>JSON.parse(KV.get('gl3.meta')).v);ok(stored===2,'the migrated meta is written back (v2)');
await p.click('#slotGo-3');await p.waitForTimeout(300);
L=await p.evaluate(()=>({slot:SLOT,abbr:T(LG.user).abbr}));ok(L.slot===3&&L.abbr==='ALA','a migrated slot (3) opens');
await p.evaluate(()=>{saveNow(true);showSlots()});await p.click('#slotNew-12');await p.waitForTimeout(150);
await p.evaluate(()=>{const t=SETUP.L.teams.find(t=>t.abbr==='OSU')||SETUP.L.teams[2];openTeamDetail(t.id)});await p.click('#coachHere');await p.waitForTimeout(300);
await p.evaluate(()=>{for(let i=0;i<5;i++){const m=document.querySelector('#modal');if(m&&!m.hidden){const o=document.querySelector('#evo-0');if(o)o.click();const x=document.querySelector('#evX');if(x)x.click();else closeModal()}}});
x=await p.evaluate(()=>{saveNow(true);return {slot:SLOT,meta:Object.keys(Saves.meta().slots).join()}});ok(x.slot===12&&x.meta==='1,3,5,12','a new dynasty fits in slot 12 after the migration');
const kb=await p.evaluate(()=>Object.fromEntries([1,3,5,12].map(n=>[n,Math.round((KV.get('gl3.slot'+n)||'').length/1024)])));console.log('SAVE KB',JSON.stringify(kb),'headshot requests',heads.length);
if(netFail)console.log(`(${netFail} team-logo requests could not reach the CDN from this machine; badges fell back to abbreviations)`);
console.log('FAILED',fails.length?fails:'none');const all=errs.concat(fails);console.log('ERRORS',all.length?all.slice(0,15):'none');await b.close();process.exit(all.length?1:0)})();
