/* Commissioner CFP override (04m): the weekly CFP rankings editor and the Selection Day field editor.
   Rankings: Commissioner mode off explains how to turn it on; on, the board edits in place (▲ / ▼, the number's
   "Move to #…" picker, a real pointer drag by the handle, Remove refilling #25 from the committee order, Add through the
   search picker); Cancel keeps the committee order; Save makes it the week's official ranking (the projected field
   follows), the log has before → after, the edit survives a save reload, Undo restores the committee order, and the next
   release can't be undone into. Field (12 teams): seeds #1 and #3 swapped and seed #12 swapped with an outside team in the
   editor; the conference-champion warning; byes, first-round hosts, tags, cfpBowls and the scheduled games follow; the team
   swapped in gives its bowl game to the team swapped out; the bracket and the selection show reflect the order; Undo and
   redo; a save reload keeps it and the bracket still links to the week's games; after the first round is played the
   quarterfinals pair correctly and editing (and undo) is locked.
   NODE_PATH=$(npm root -g) node tools/qa/cfpedit.js [web/index.html] [TEAM]                                          */
const Q=require('./_boot');
const argv=process.argv.slice(2),PAGE=argv[0],TEAM=argv[1]||'UGA';
const fails=[],ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'ok   ':'FAIL ')+m)};
(async()=>{const b=await Q.launch(),errs=[];const p=await Q.newPage(b,390,844,errs);
await p.goto(Q.pageURL(PAGE));await p.waitForTimeout(400);
await Q.startDynasty(p,TEAM);
await p.evaluate(()=>{LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.uniReveal=false;LG.event=null;try{KV.set('gl.tourDone','1')}catch(e){}});
const sim=cond=>p.evaluate(c=>{const f=new Function('return ('+c+')');for(let i=0;i<40&&!f();i++){finishWeek(LG);LG.event=null;const m=document.querySelector('#modal');if(m&&!m.hidden)closeModal()}saveNow(true);return {week:LG.week,label:weekLabel(LG),R:LG.R}},cond);
const board=()=>p.evaluate(()=>{LG.cfpSeen=cfpData()?cfpData().key:LG.cfpSeen;RANK_MODE='cfp';showHub('rankings');if(typeof cfpClose==='function')cfpClose(true);return true});

/* 1. the first CFP rankings */
const w1=await sim('LG.cfpRank&&LG.cfpRank.length>0');console.log('rankings out:',JSON.stringify(w1));
await board();
const off=await p.evaluate(()=>{const o={},b=document.querySelector('#cfeRank');o.btn=!!b;if(!b)return o;b.click();const m=document.querySelector('#modal');
  o.modal=!m.hidden&&/Settings › Commissioner/.test(m.textContent)&&!!document.querySelector('#cfeSet');o.closed=!CFE.m&&!document.querySelector('#cfe');closeModal();return o});
ok(off.btn&&off.modal&&off.closed,'Commissioner mode off: the board has Edit rankings, and it explains how to turn the mode on '+JSON.stringify(off));
await p.evaluate(()=>{LG.settings.commish=true;cmState().ok=1;cmNav();showHub('rankings')});

/* 2. Cancel keeps the committee order */
const cx=await p.evaluate(()=>{const o={},r0=LG.cfpRank.join();document.querySelector('#cfeRank').click();o.ed=!!document.querySelector('#cfe[data-m="rank"]');o.rows=document.querySelectorAll('#cfeList .cfe-r').length;const sh=document.querySelector('#cfe'),hb=document.querySelector('#hub').getBoundingClientRect();o.sheet=sh.offsetTop===0&&sh.offsetLeft===0&&sh.offsetHeight>=hb.height-1&&sh.offsetWidth>=hb.width-1&&hb.height>=innerHeight-1;   /* layout box (the entry slide is a transform) */
  o.saveOff=document.querySelector('#cfeSave').disabled;document.querySelector('#cfeList [data-up="1"]').click();o.dirty=!document.querySelector('#cfeSave').disabled;
  document.querySelector('#cfeX').click();o.same=LG.cfpRank.join()===r0&&!document.querySelector('#cfe')&&!!document.querySelector('.cfpb .cfpr');return o});
ok(cx.ed&&cx.rows===25&&cx.sheet,'Edit rankings opens the Top 25 editor as a full-screen sheet ('+cx.rows+' rows)');ok(cx.saveOff&&cx.dirty,'Save is off until something changes');ok(cx.same,'Cancel leaves the official ranking alone');

/* 3. the edit: ▲, ▼, Move to #…, a pointer drag, Remove, Add */
const st=await p.evaluate(()=>{document.querySelector('#cfeRank').click();return {com:LG.cfpRank.slice(),key:cfeKey()}});
const D=()=>p.evaluate(()=>CFE.D.slice());
await p.click('#cfeList [data-up="2"]');let d=await D();ok(d[1]===st.com[2]&&d[2]===st.com[1],'▲ moves #3 up to #2');
await p.click('#cfeList [data-dn="0"]');d=await D();ok(d[0]===st.com[2]&&d[1]===st.com[0],'▼ moves #1 down to #2');
await p.selectOption('#cfeList select[data-mv="9"]','0');d=await D();const mv10=st.com[9];ok(d[0]===mv10,'Move to #… puts #10 at #1');
await p.evaluate(()=>{document.querySelector('#cfeList .cfe-r:nth-child(2)').scrollIntoView({block:'start'})});await p.waitForTimeout(150);   /* rows 2–8 inside the sheet's list, clear of its edge auto-scroll */
const before=await D();const hb=await p.$$eval('#cfeList .cfe-r',rs=>rs.map(r=>{const h=r.querySelector('.cfe-h').getBoundingClientRect(),b=r.getBoundingClientRect();return {x:h.x+h.width/2,y:h.y+h.height/2,top:b.top}}));
await p.mouse.move(hb[7].x,hb[7].y);await p.mouse.down();for(let k=1;k<=10;k++){await p.mouse.move(hb[7].x,hb[7].y+(hb[3].top+6-hb[7].y)*k/10);await p.waitForTimeout(40)}
await p.waitForTimeout(150);await p.mouse.up();await p.waitForTimeout(150);d=await D();
const exp=before.slice();exp.splice(3,0,exp.splice(7,1)[0]);
ok(d.join()===exp.join(),'dragging #8 by its handle drops it at #4 ('+(d.indexOf(before[7])+1)+')');
const dom=await p.$$eval('#cfeList .cfe-r',rs=>rs.map(r=>+r.dataset.id));ok(dom.join()===d.join(),'the list on screen matches the draft after the drop');
const rm=await p.evaluate(()=>{const o={},v=CFE.D.slice(),x=v[4];document.querySelector('#cfeList [data-rm="4"]').click();const com=cfeCom();
  o.n=CFE.D.length;o.gone=!CFE.D.includes(x);o.refill=CFE.D[24]===com.find(id=>!v.includes(id));o.x=x;return o});
ok(rm.n===25&&rm.gone&&rm.refill,'Remove takes the team out and refills #25 from the committee order');
const add=await p.evaluate(()=>{const v=CFE.D.slice(),c=cfeCom(),pick=c.filter(id=>!v.includes(id))[6];document.querySelector('#cfeAdd').click();const q=document.querySelector('#cfePQ');
  q.value=T(pick).city;q.dispatchEvent(new Event('input'));const b=document.querySelector(`#cfePL [data-pk="${pick}"]`);const o={found:!!b,pick};if(b)b.click();o.at25=CFE.D[24]===pick&&CFE.D.length===25&&document.querySelector('#modal').hidden;return o});
ok(add.found&&add.at25,'Add: the search finds a team outside the 25 and it comes in at #25');
const sv=await p.evaluate(()=>{const o={},v=CFE.D.slice();document.querySelector('#cfeSave').click();o.top=LG.cfpRank.slice(0,25).join()===v.join();o.closed=!document.querySelector('#cfe');
  o.full=new Set(LG.cfpRank).size===LG.cfpRank.length&&LG.cfpRank.length===LG.teams.filter(t=>!isFCS(t)).length;
  const P=projectCFP(LG),pos=id=>LG.cfpRank.indexOf(id);o.seed1=P.seeds[0]===v[0];o.sorted=P.seeds.every((id,i)=>!i||pos(P.seeds[i-1])<pos(id));
  o.board=document.querySelector('.cfpb .cfpr[data-r="1"]').dataset.team===String(v[0])&&!!document.querySelector('.cfe-bar .cm-flag');o.v=v;
  const L=LG.cm.log.filter(e=>e[2]==='f');o.log=L.map(e=>e[3].split(' · ').pop()+' '+e[4]+'→'+e[5]);o.undoBtn=!!document.querySelector('#cfeUndo');return o});
ok(sv.top&&sv.closed&&sv.full,'Save: the edited Top 25 is the official CFP ranking (everyone else follows in committee order)');
ok(sv.seed1&&sv.sorted,'the projected field follows the edited order (No. 1 seed = the new #1)');ok(sv.board,'the board shows the new order and a Commissioner edit tag');
const mvName=await p.evaluate(id=>T(id).city,mv10);
ok(sv.log.some(x=>x.startsWith(mvName+' #10→#1'))&&sv.log.some(x=>/\(added\) /.test(x))&&sv.log.some(x=>/\(removed\) #\d+→Unranked/.test(x)),'log: before → after for the moved, added and removed teams: '+sv.log.join(' | '));
ok(sv.undoBtn,'the board offers Undo for the change just made');

/* 4. the save reload keeps the weekly edit; Undo restores the committee order */
await p.reload();await p.waitForSelector('#slotGo-1',{timeout:20000});await p.click('#slotGo-1');await p.waitForFunction(()=>LG&&!document.querySelector('#hub').hidden,null,{timeout:30000});
const rl=await p.evaluate(v=>({top:LG.cfpRank.slice(0,25).join()===v.join(),ed:!!LG.cfpEd&&LG.cfpEd.k===cfeKey(),on:cmOn()}),sv.v);
ok(rl.top&&rl.ed&&rl.on,'reloaded: the edited ranking is still the official one '+JSON.stringify(rl));
const un=await p.evaluate(c=>{const n=LG.cm.log.length,e=cmUndo();return {e,back:LG.cfpRank.join()===c.join(),lines:n-LG.cm.log.length,ed:!LG.cfpEd}},st.com);
ok(!un.e&&un.back&&un.lines>0&&un.ed,'Undo puts the committee order back and removes its log lines');
/* a new release replaces the edit, and the old edit can't be undone into it */
const nx=await p.evaluate(()=>{const v=LG.cfpRank.slice(0,25);[v[0],v[1]]=[v[1],v[0]];const e=cfpRankSave(v);finishWeek(LG);LG.event=null;closeModal();
  const s=cfeCom().join()===LG.cfpRank.join(),u=cmUndo();return {e,s,u}});
ok(!nx.e&&nx.s&&nx.u==='That change can no longer be undone','the next week\'s release starts fresh; undoing the old edit is refused quietly');

/* 5. Selection Day: the 12-team field */
const w2=await sim('!!LG.cfp');console.log('selection day:',JSON.stringify(w2));await board();
const f0=await p.evaluate(()=>{const c=LG.cfp,o={n:c.n,seeds:c.seeds.length,r1:c.r1.length,S0:c.seeds.slice(),auto:c.auto.slice(),btn:!!document.querySelector('#cfeField'),wk:LG.week};
  const ord=selOrder(LG);o.X=ord.find(id=>!c.seeds.includes(id)&&cfeBowlOf(LG,id));o.Xb=o.X!=null?cfeBowlOf(LG,o.X).g.tag:null;o.apps=[o.X,c.seeds[11]].map(id=>LG.teams[id].playoffApps);return o});
ok(f0.n===12&&f0.seeds===12&&f0.r1===4,'Selection Day: a 12-team field with four first-round games '+JSON.stringify({n:f0.n,r1:f0.r1}));ok(f0.btn,'the board has Edit field');
await p.click('#cfeField');await p.waitForSelector('#cfe[data-m="field"]');
await p.selectOption('#cfeList select[data-mv="0"]','2');await p.selectOption('#cfeList select[data-mv="1"]','0');
d=await D();ok(d[0]===f0.S0[2]&&d[1]===f0.S0[1]&&d[2]===f0.S0[0],'seeds #1 and #3 swapped in the editor');
await p.click('#cfeList [data-sw="11"]');await p.waitForSelector('#cfePQ');
const xc=await p.evaluate(x=>T(x).city,f0.X);await p.fill('#cfePQ',xc);await p.click(`#cfePL [data-pk="${f0.X}"]`);
d=await D();ok(d[11]===f0.X&&!d.includes(f0.S0[11]),'seed #12 swapped with an outside team ('+xc+')');
const wn=await p.evaluate(a=>{const w=document.querySelector('#cfe .cfe-warn'),u=a.find(id=>CFE.D.includes(id)),t=CFE.D.slice();t[t.indexOf(u)]=selOrder(LG).find(id=>!t.includes(id));
  return {shown:!!w&&/A conference champion is left out/.test(w.textContent),unit:cfeWarns(t).length===cfeWarns(CFE.D).length+1&&cfeWarns(t).every(x=>/automatic bid/.test(x)),newTag:/New/.test(document.querySelector('#cfeList .cfe-r:nth-child(12)').textContent)}},f0.auto);
const s12auto=f0.auto.includes(f0.S0[11]);
ok(wn.shown===s12auto,`warning "A conference champion is left out" ${s12auto?'shown (seed #12 held an automatic bid)':'not shown (seed #12 was an at-large team)'}`);
ok(wn.unit,'leaving any automatic-bid champion out raises the warning');ok(wn.newTag,'the team swapped in is tagged New');
const draft=await D();
const fs=await p.evaluate(o=>{const c=LG.cfp,r={},s=c.seeds;document.querySelector('#cfeSave').click();r.saved=s!==c.seeds&&c.seeds.join()===o.d.join();const S=c.seeds;
  r.r1=c.r1.every((g,j)=>g.h===S[4+j]&&g.a===S[11-j]&&!g.neutral&&g.tag===`CFP First Round · #${5+j} vs #${12-j}`&&g.hs==null);
  r.byes=c.r1.every(g=>!S.slice(0,4).includes(g.h)&&!S.slice(0,4).includes(g.a));
  const W=LG.weeks[LG.week].games;r.same=c.r1.every(g=>W.includes(g));const cnt={};for(const g of W)for(const id of [g.h,g.a])cnt[id]=(cnt[id]||0)+1;r.once=Object.values(cnt).every(n=>n===1);
  r.bw=JSON.stringify(c.bw)===JSON.stringify(cfpBowls(LG,S));
  const xb=W.find(g=>g.bowl&&(g.h===o.X||g.a===o.X)),ob=W.find(g=>g.tag===o.Xb);r.bowl=!xb&&!!ob&&(ob.h===o.S12||ob.a===o.S12);
  r.apps=[o.X,o.S12].map(id=>LG.teams[id].playoffApps);r.flag=c.ed===1&&c.com.join()===o.S0.join();
  showHub('playoff');const sd=id=>{const e=document.querySelector(`.cfp .bt[data-team="${id}"] .sd`);return e?e.textContent:''};r.bracket=sd(S[0])==='1'&&sd(o.X)==='12'&&sd(o.S0[0])==='3';
  r.bnote=/Commissioner edit/.test(document.querySelector('.cfp').textContent);
  RANK_MODE='cfp';showHub('rankings');cfpShow();cfpAll();const sh=document.querySelector('#cfpShow .cfb-path .cfb-bye .cfb-t');r.show=!!sh&&sh.querySelector('i').textContent==='1'&&sh.textContent.includes(T(S[0]).city.toUpperCase())||(!!sh&&sh.textContent.toUpperCase().includes(T(S[0]).city.toUpperCase()));
  r.showX=[...document.querySelectorAll('#cfpShow .cfb-r1 .cfb-t')].some(e=>e.querySelector('i').textContent==='12'&&e.textContent.toUpperCase().includes(T(o.X).city.toUpperCase()));cfpClose(true);
  r.hosts=c.r1.map(g=>T(g.h).abbr).join(',');
  const L=LG.cm.log.filter(e=>e[2]==='f'&&/^CFP field|^Bowls/.test(e[3]));r.log=L.map(e=>e[3].replace('CFP field · ','')+': '+e[4]+' → '+e[5]);return r},{d:draft,X:f0.X,Xb:f0.Xb,S12:f0.S0[11],S0:f0.S0});
ok(fs.saved,'Save field: the seeds are the edited order');ok(fs.byes&&fs.r1,'byes go to the new seeds 1–4; first-round games are #5–#8 hosting #12–#9 ('+fs.hosts+')');
ok(fs.same&&fs.once,'the scheduled games are the bracket\'s own objects and nobody plays twice that week');ok(fs.bw,'the quarterfinal / semifinal bowl mapping is recomputed (cfpBowls)');
ok(fs.bowl,'the team swapped in hands its bowl game ('+f0.Xb+') to the team swapped out');
ok(fs.apps[0]===f0.apps[0]+1&&fs.apps[1]===f0.apps[1]-1,'playoff appearances follow the swap');ok(fs.flag,'the committee seeds are kept and the field is marked edited');
ok(fs.bracket&&fs.bnote,'the bracket shows the new seeds (#1 and #3 swapped, the new #12) and the commissioner note');ok(fs.show&&fs.showX,'the selection show\'s bracket reflects the edited seeds');
ok(fs.log.some(x=>/^seed · .+: #3 → #1$/.test(x))&&fs.log.some(x=>/\(in\): Out \(/.test(x))&&fs.log.some(x=>/\(out\): Seed #12 → Out/.test(x))&&fs.log.some(x=>/^byes/.test(x)),'log: seeds, in, out, byes before → after: '+fs.log.join(' | '));

/* 6. Undo, then the same edit again; a save reload keeps it */
const ur=await p.evaluate(o=>{const c=LG.cfp,r={},W=LG.weeks[LG.week].games;r.e=cmUndo();r.seeds=c.seeds.join()===o.S0.join();r.r1=c.r1.every((g,j)=>g.h===o.S0[4+j]&&g.a===o.S0[11-j]);
  const ob=W.find(g=>g.tag===o.Xb);r.bowl=!!ob&&(ob.h===o.X||ob.a===o.X);r.flag=!c.ed&&!c.com;r.apps=[o.X,o.S12].map(id=>LG.teams[id].playoffApps).join()===o.apps.join();
  r.again=cfpFieldSave(o.d.slice());r.re=c.seeds.join()===o.d.join();saveNow(true);return r},{d:draft,X:f0.X,Xb:f0.Xb,S12:f0.S0[11],S0:f0.S0,apps:f0.apps});
ok(!ur.e&&ur.seeds&&ur.r1&&ur.bowl&&ur.flag&&ur.apps,'Undo restores the committee field, the first-round games, the bowl and the counts '+JSON.stringify(ur));ok(!ur.again&&ur.re,'the same edit applied again');
await p.reload();await p.waitForSelector('#slotGo-1',{timeout:20000});await p.click('#slotGo-1');await p.waitForFunction(()=>LG&&!document.querySelector('#hub').hidden,null,{timeout:30000});
const rf=await p.evaluate(dd=>{const c=LG.cfp,W=LG.weeks[LG.week].games;return {seeds:c.seeds.join()===dd.join(),link:c.r1.every(g=>W.includes(g)),r1:c.r1.every((g,j)=>g.h===dd[4+j]&&g.a===dd[11-j]),ed:c.ed===1}},draft);
ok(rf.seeds&&rf.r1&&rf.ed,'save reload: the edited field and its first-round games are kept');ok(rf.link,'after the reload the bracket points at the week\'s own game objects');

/* 7. the first round is played: quarterfinals pair correctly, editing and undo are locked */
const lk=await p.evaluate(dd=>{const c=LG.cfp,n0=LG.cm.log.length,r={};finishWeek(LG);LG.event=null;closeModal();
  const win=c.r1.map(g=>g.hs!=null?winner(g):null);r.played=win.every(x=>x!=null);r.qf=c.qf.length===4&&c.qf.every((g,j)=>g.h===dd[j]&&g.a===win[3-j]&&g.tag===`CFP Quarterfinal · ${c.bw.qf[j].n}`);
  r.state=cfeFieldState();RANK_MODE='cfp';showHub('rankings');cfpClose(true);r.noBtn=!document.querySelector('#cfeField')&&/Field locked/.test(document.querySelector('.cfpb').textContent);
  cfeOpen('field');r.noEd=!CFE.m&&!document.querySelector('#cfe');const t=c.seeds.slice();[t[0],t[1]]=[t[1],t[0]];r.save=cfpFieldSave(t);r.u=cmUndo();r.same=c.seeds.join()===dd.join()&&LG.cm.log.length===n0;
  CM_UI.v='league';showHub('commish');const fb=document.querySelector('#cmCfpF');r.league=!!document.querySelector('#cmCfpR')&&!!fb&&fb.disabled;return r},draft);
ok(lk.played&&lk.qf,'first round played: quarterfinals pair the new seeds 1–4 with the right winners at the recomputed bowls');
ok(lk.state==='played'&&lk.noBtn&&lk.noEd&&/locked/.test(lk.save),'after a playoff game the field is locked (no Edit field, editor refused: "'+lk.save+'")');
ok(lk.u==='That change can no longer be undone'&&lk.same,'Undo of the field edit is refused once the playoff has started');ok(lk.league,'Commissioner › League lists the CFP tools (Edit field disabled now)');

const E=[...errs,...fails];console.log('ERRORS',E.length?E.slice(0,20):'none');await b.close();process.exit(E.length?1:0)})().catch(e=>{console.error(e);console.log('ERRORS',[String(e&&e.message||e)]);process.exit(1)});
