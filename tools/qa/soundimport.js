/* Team sounds (07b v9): Settings › Fight songs › Team sounds on a page that stands in for the iOS shell (a kv/kvget bridge
   over an in-page store, so sounds take the device path: cold shell keys, fetched with KV.need). Checks that an old single
   recording migrates to the team's Fight song moment, imports generated WAVs into two moments through the real file inputs,
   the editor (waveform drawn; trim, volume, fades and the name persist), a 3 MB file round-tripping through 400 KB pieces
   (and leaving memory after it is read), the storage meter, the team picker (search, My team, which teams have sounds), the
   moments firing in a live game (touchdown → Fight song, timeout → Timeout / break with the drumline muted, final whistle →
   Victory; a moment without a sound keeps the old sound), sounds kept out of saves, and Delete.
   NODE_PATH=$(npm root -g) node tools/qa/soundimport.js [web/index.html] [TEAM]                                        */
const Q=require('./_boot'),fs=require('fs'),os=require('os'),path=require('path');
const PAGE=process.argv[2]||'web/index.html',TEAM=process.argv[3]||'MICH',OLDT='OSU',TMP=fs.mkdtempSync(path.join(os.tmpdir(),'glsx-'));
/* a mono 16-bit WAV: a tone with a slow swell, so the waveform has a shape */
function wav(sec,hz,sr){const n=Math.round(sr*sec),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){const t=i/sr,env=Math.min(1,t/.05)*(.35+.65*Math.abs(Math.sin(t*Math.PI*.9)));b.writeInt16LE(Math.round(Math.sin(t*2*Math.PI*hz)*12000*env),44+i*2)}return b}
const file=(name,buf)=>{const f=path.join(TMP,name);fs.writeFileSync(f,buf);return f};
const fnv=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h};
const W1=file('qa-horn.wav',wav(2.4,440,8000)),W2=file('Victory_Bells.wav',wav(1.8,660,8000)),BIG=wav(71.4,330,22050),W3=file('big-crowd.wav',BIG);
const BIG64=BIG.toString('base64'),OLD='data:audio/wav;base64,'+wav(1.1,520,8000).toString('base64');
(async()=>{const b=await Q.launch(),errs=[],out={};let fail=0;const ok=(k,v,good)=>{out[k]=v;if(!good){fail++;console.log('FAIL',k,JSON.stringify(v).slice(0,600))}};
const p=await Q.newPage(b,844,390,errs);
/* the shell: UserDefaults is an in-page Map; keys over 16 KB are listed as lazy at launch, like GameViewController */
await p.addInitScript(seed=>{const store=new Map(Object.entries(seed));window.__NSTORE__=store;window.__NATIVE_KV__={};window.__NATIVE_KV_LAZY__=Object.keys(seed);
  window.webkit={messageHandlers:{kv:{postMessage(m){if(!m||typeof m.k!=='string')return;if(m.v==='')store.delete(m.k);else store.set(m.k,String(m.v))}},
    kvget:{postMessage(m){setTimeout(()=>{const o={};for(const k of m.keys)o[k]=store.get(k)||'';if(window.__kvReply)window.__kvReply(m.id,o)},5)}}}}},{['gl.fsa.a'+OLDT]:OLD});
await p.goto(Q.pageURL(PAGE));await Q.startDynasty(p,TEAM);
await p.evaluate(()=>{LG.settings.pregame=false;LG.settings.halftime=false;LG.settings.defMode='sim'});
/* 1. the old recording became the team's first Fight song sound (pieces in the shell, the old key gone) */
const mig=await p.evaluate(async o=>{await sxLoad();const t=LG.teams.find(x=>x.abbr===o),cl=t?sxClips(t,'fight'):[],c=cl[0],S=window.__NSTORE__;
  return {n:cl.length,name:c&&c.name,oldGone:!S.has('gl.fsa.a'+o)&&!KV.lazy.has('gl.fsa.a'+o),pieces:c?[...S.keys()].filter(k=>k.startsWith(`gl.fsa.a${o}.${c.id}.`)).length:0,has:!!t&&fsHasAudio(t),status:t&&fsStatus(t),
    plays:c?await sxBuf(t,c).then(b=>+b.duration.toFixed(2)).catch(e=>'ERR '+e.message):null}},OLDT);
ok('old recording migrated',mig,mig.n===1&&mig.name==='My recording'&&mig.oldGone&&mig.pieces===1&&mig.has&&mig.status==='Your fight song'&&Math.abs(mig.plays-1.1)<.05);
/* 2. Settings › Fight songs › Team sounds: the team picker */
await p.evaluate(()=>{showHub('settings');document.querySelector('#sx-fsManage').click()});await p.waitForSelector('#fsList .sx-team',{timeout:15000});
const pick=await p.evaluate(o=>{const rows=[...document.querySelectorAll('#fsList .sx-team')],t=LG.teams.find(x=>x.abbr===o),r=document.querySelector(`#fsList [data-fst="${t.id}"]`);
  const q=document.querySelector('#fsQ');q.value='ohio st';q.dispatchEvent(new Event('input'));const found=[...document.querySelectorAll('#fsList .sx-team')].map(x=>x.querySelector('b').textContent);q.value='';q.dispatchEvent(new Event('input'));
  return {rows:rows.length,first:rows[0]&&rows[0].textContent.replace(/\s+/g,' '),old:r&&r.textContent.replace(/\s+/g,' '),found,meter:document.querySelector('.sx-store small').textContent,mine:!!document.querySelector('#sxMine')}},OLDT);
ok('team picker',pick,pick.rows>=40&&/You/.test(pick.first)&&/1 sound/.test(pick.old)&&pick.found.length>=1&&pick.found.length<=3&&pick.mine&&/MB of 150 MB · 1 sound · 1 team/.test(pick.meter));
/* 3. My team → its moments; a WAV into Fight song through the file input → the editor with its waveform */
await p.click('#sxMine');await p.waitForSelector('.sx-ms');
const tv=await p.evaluate(()=>({moments:[...document.querySelectorAll('.sx-m')].map(m=>m.dataset.m),inputs:document.querySelectorAll('[data-sxadd]').length,accept:document.querySelector('[data-sxadd]').accept,head:document.querySelector('.sx-head').textContent.replace(/\s+/g,' ')}));
ok('team view',tv,tv.moments.join()==='fight,entrance,victory,fg,stop,third,half,rivalry,timeout'&&tv.inputs===9&&/\.caf/.test(tv.accept)&&/audio\/\*/.test(tv.accept));
const waitEditor=()=>p.waitForFunction(()=>{const w=document.querySelector('#sxWl');return document.querySelector('#sxWave')&&w&&w.hidden},null,{timeout:20000});
await p.setInputFiles('[data-sxadd="fight"]',W1);await waitEditor();await p.waitForTimeout(150);
const ed=await p.evaluate(()=>{const cv=document.querySelector('#sxWave'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let on=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)on++;   /* the bars (opaque), not the tinted trim window */
  return {w:cv.width,h:cv.height,ink:+(on/(cv.width*cv.height)).toFixed(3),name:document.querySelector('#sxName').value,tl:document.querySelector('#sxTl').textContent,end:+document.querySelector('#sxE').max}});
ok('editor + waveform',ed,ed.w>150&&ed.ink>.05&&ed.ink<.9&&ed.name==='qa-horn'&&/^2\.4 s of 2\.4 s$/.test(ed.tl)&&Math.abs(ed.end-2.4)<.05);
/* 4. trim, volume, fades and the name persist (in the index the shell stores, and after it is read again) */
await p.evaluate(()=>{const set=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))};set('sxS',.4);set('sxE',1.6);set('sxV',80);set('sxFi',.2);set('sxFo',.3);
  const n=document.querySelector('#sxName');n.value='QA horn';n.dispatchEvent(new Event('input'));n.dispatchEvent(new Event('change'))});
await p.click('#sxDone');await p.waitForSelector('.sx-ms');
const per=await p.evaluate(()=>{const me=T(LG.user),raw=JSON.parse(window.__NSTORE__.get('gl.fsx')||'{}'),e=raw.teams&&Object.values(raw.teams).find(x=>x.clips.some(c=>c.m==='fight'&&c.name==='QA horn'));SX.idx=null;
  const c=sxClips(me,'fight')[0];return {stored:e?e.clips.find(c=>c.m==='fight'):null,reread:c&&{name:c.name,s:c.s,e:c.e,vol:c.vol,fi:c.fi,fo:c.fo,len:+sxLen(c).toFixed(2)},pill:document.querySelector('.sx-m[data-m="fight"] .sx-clip').textContent}});
const pc=per.stored,pr=per.reread;ok('edits persist',per,pc&&pr&&pc.s===.4&&pc.e===1.6&&pc.vol===.8&&pc.fi===.2&&pc.fo===.3&&pr.name==='QA horn'&&pr.s===.4&&pr.e===1.6&&pr.len===1.2&&/QA horn/.test(per.pill)&&/0:01\.2/.test(per.pill));
/* 5. a second moment: Victory */
await p.setInputFiles('[data-sxadd="victory"]',W2);await waitEditor();
const v2=await p.evaluate(()=>({name:document.querySelector('#sxName').value,mom:document.querySelector('#sxMom').value}));ok('second moment',v2,v2.name==='Victory Bells'&&v2.mom==='victory');
await p.click('#sxDone');await p.waitForSelector('.sx-ms');
/* 6. a 3 MB file through 400 KB pieces: stored in the shell, read back byte for byte, then out of memory again */
await p.setInputFiles('[data-sxadd="timeout"]',W3);await waitEditor();
const big=await p.evaluate(async([h,len])=>{const me=T(LG.user),r=sxTeam(me),c=sxClips(me,'timeout')[0],S=window.__NSTORE__,ks=[...S.keys()].filter(k=>k.startsWith(`gl.fsa.${r.k}.${c.id}.`));
  SX.dec.delete(c.id);const s=await sxData(r.k,c);let f=0x811c9dc5;for(let i=0;i<s.length;i++){f^=s.charCodeAt(i);f=Math.imul(f,0x01000193)>>>0}
  const inMem=ks.filter(k=>window.__NATIVE_KV__[k]!=null).length,lazy=ks.filter(k=>KV.lazy.has(k)).length,b=await sxBuf(me,c);
  return {n:c.n,pieces:ks.length,maxPiece:Math.max(...ks.map(k=>S.get(k).length)),b:c.b,len,same:f===h,inMem,lazy,dur:+b.duration.toFixed(1),bytes:c.bytes,meter:document.querySelector('.sx-store small')?document.querySelector('.sx-store small').textContent:''}},[fnv(BIG64),BIG64.length]);
ok('3 MB round trip',big,big.n===Math.ceil(big.len/400000)&&big.pieces===big.n&&big.maxPiece===400000&&big.b===big.len&&big.same&&big.inMem===0&&big.lazy===big.n&&Math.abs(big.dur-71.4)<.1&&big.bytes===BIG.length);
await p.click('#sxDone');await p.waitForSelector('.sx-ms');
const meter=await p.evaluate(()=>({text:document.querySelector('.sx-store small').textContent,w:document.querySelector('.sx-bar i').style.width,used:sxUsed()}));
ok('storage meter',meter,/^4\.\d MB of 150 MB · 4 sounds · 2 teams$/.test(meter.text)&&parseFloat(meter.w)>1&&meter.used.n===4);
/* 7. the picker shows which teams have sounds */
await p.click('#sxBack');await p.waitForSelector('#fsList .sx-team');await p.click('[data-sxf="1"]');await p.waitForSelector('#fsList .sx-team');
const only=await p.evaluate(()=>[...document.querySelectorAll('#fsList .sx-team')].map(r=>r.querySelector('b').textContent.replace(/You$/,'')+' '+(r.querySelector('.sx-n')||{}).textContent));
ok('with sounds filter',only,only.length===2&&only.some(x=>/3 sounds/.test(x))&&only.some(x=>/1 sound$/.test(x)));
await p.evaluate(()=>closeModal());
/* 8. never in a save */
const sv=await p.evaluate(()=>{saveNow(true);const ids=Object.values(sxIdx().teams).flatMap(e=>e.clips.map(c=>c.id)),txt=[...window.__NSTORE__.entries()].filter(([k])=>/^gl3\.(slot|live)/.test(k)).map(([,v])=>v).join('')+JSON.stringify(LG);
  return {saved:txt.length,leaks:ids.filter(id=>txt.includes(id)).length,fsa:txt.includes('gl.fsa.'),settings:Object.keys(LG.settings).filter(k=>/^sx|sound/i.test(k))}});
ok('not in saves',sv,sv.saved>1000&&sv.leaks===0&&!sv.fsa);
/* 9. the moments in a live game */
await p.evaluate(()=>showHub('home'));await Q.toUserGame(p);
const ph=await p.evaluate(async()=>{const vis=s=>{const e=document.querySelector(s);return e&&!e.hidden};
  for(let n=0;n<400&&!['kick','live','presnap'].includes(S.phase);n++){if(vis('#studio')&&document.querySelector('#studioGo'))document.querySelector('#studioGo').click();
    if(vis('#opt')){const bs=[...document.querySelectorAll('#optRow button')];if(bs[0])bs[0].click()}const k=document.querySelector('#kickoff');if(k&&k.offsetParent)k.click();await new Promise(r=>setTimeout(r,50))}
  ac();muted=false;LG.settings.muted=false;fsStop(.01);return S.phase});
const cur=()=>p.evaluate(()=>{const c=FS.cur;return c?{kind:c.kind,moment:c.moment||null,mode:c.mode,team:c.team.abbr,clip:c.clip||null,nodes:c.src.length,log:SX.log.slice(-1)[0]||null,mute:(FS.dlMute||0)>performance.now()}:null});
const fire=async(fn,wait)=>{await p.evaluate(fn);await p.waitForTimeout(wait);return cur()};
const td=await fire(()=>{SX.log.length=0;S.conv=false;fx('td',{team:S.home})},1900);
ok('td → Fight song',td,ph!=='hub'&&td&&td.kind==='custom'&&td.moment==='fight'&&td.mode==='td'&&td.nodes===1&&td.log&&td.log.m==='fight');
const to=await fire(()=>{fx('timeout',{team:S.home})},250);ok('timeout → Timeout / break',to,to&&to.moment==='timeout'&&to.mute);
const stop=await fire(()=>{fx('sack',{team:S.away})},500);ok('no Defensive stop sound: unchanged',stop,stop&&stop.moment==='timeout');
const opp=await fire(()=>{fx('td',{team:S.away})},1700);ok('opponent td: its own sound or the band',opp,opp&&(opp.team===OLDT?opp.kind==='custom'&&opp.moment==='fight':(opp.kind==='synth'||opp.kind==='generic')&&!opp.moment));
const win=await fire(()=>{S.score=[24,17];fx('final',{won:true})},1500);ok('final → Victory',win,win&&win.moment==='victory'&&win.mode==='victory'&&win.nodes===1&&win.log.m==='victory');
await p.evaluate(()=>{fsStop(.01);S.score=[0,0]});
/* 10. Delete (through the editor, two taps): the sound and its pieces go */
await p.evaluate(()=>fsOpenManager());await p.waitForSelector('#sxMine');await p.click('#sxMine');await p.waitForSelector('.sx-ms');
const before=await p.evaluate(()=>({n:sxUsed().n,big:sxClips(T(LG.user),'timeout')[0].id}));
await p.click('.sx-m[data-m="timeout"] .sx-clip');await waitEditor();await p.click('#sxDel');await p.click('#sxDel');await p.waitForSelector('.sx-ms');
const del=await p.evaluate(id=>({n:sxUsed().n,left:[...window.__NSTORE__.keys()].filter(k=>k.includes('.'+id+'.')).length,lazy:[...KV.lazy].filter(k=>k.includes('.'+id+'.')).length,moment:document.querySelector('.sx-m[data-m="timeout"]').textContent.replace(/\s+/g,' '),meter:document.querySelector('.sx-store small').textContent}),before.big);
ok('delete',{before,del},del.n===before.n-1&&del.left===0&&del.lazy===0&&/The drumline/.test(del.moment)&&/ 3 sounds/.test(del.meter));
await p.evaluate(()=>closeModal());
console.log('RESULTS',JSON.stringify(out,null,1));
console.log('ERRORS',errs.length?errs.slice(0,15):'none');await b.close();process.exit(errs.length||fail?1:0)})();
