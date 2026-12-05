/* Step 9A: menu styles (01c UI, 99u Team colors, Settings › Look).
   1. Team colors is the default; the title screen wears the fallback palette.
   2. Palette math: every built-in program plus extreme pairs (white/white, black/black, yellow/white, clashing pairs, bad
      input) gives text/fill pairs of at least 4.5:1.
   3. Eight representative schools (red, two light golds, white, black/black, navy & gold, orange & purple, Carolina blue &
      navy) take over the user's program through a job change (takeJob); the rendered hub is measured with the computed
      colours (text over its composited background): tab labels, primary button text, card text, chips, segments, the
      header band and strap, sub-tabs. Body text 4.5:1, large text 3:1.
   4. The style switch (Settings › Look) persists across a reload; Broadcast keeps the raw school colours.
   5. Every hub tab renders without page errors in both styles, portrait and landscape.
   6. Live updates: a job change, the title screen (fallback) and loading another slot each repaint the theme.
   NODE_PATH=$(npm root -g) node tools/qa/uitheme.js [web/index.html] [shots-outdir]
   Exit 1 on any failed check or page error; the failures are listed on the ERRORS line. */
const Q=require('./_boot'),fs=require('fs'),path=require('path');
const OUT=process.argv[3]||'';
const TEAMS=[['red','ALA','#9E1B32','#FFFFFF'],['gold','WVU','#FFC600','#EAAA00'],['pale-gold','COLO','#D1C57E','#FFD200'],['white','TCU','#FFFFFF','#4D1979'],
  ['black','MIZ','#000000','#000000'],['navy-gold','ND','#00122B','#AE9142'],['clash','CLEM','#F66733','#522D80'],['light-blue','UNC','#99BFE5','#13294B']];
(async()=>{const b=await Q.launch(),errs=[],fails=[],ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails.push(m)};
const p=await Q.newPage(b,390,844,errs);
await p.goto(Q.pageURL(process.argv[2]));await p.waitForSelector('#slotNew-1',{timeout:15000});
const shot=async n=>{if(!OUT)return;fs.mkdirSync(OUT,{recursive:true});await p.waitForTimeout(250);await p.screenshot({path:path.join(OUT,n+'.png')})};
/* contrast probe: the text colour (with every ancestor's opacity) over its background composited up to the first opaque
   layer; colors may come back as rgb(), rgba() or color(srgb …) (color-mix) */
const PROBE=()=>{window.__C={
  parse(s){s=String(s).trim();let m=s.match(/^rgba?\(([^)]+)\)$/);if(m){const a=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1}}
    m=s.match(/^color\(srgb\s+([^)]+)\)$/);if(m){const a=m[1].split(/[\s\/]+/).filter(Boolean).map(parseFloat);return {r:a[0]*255,g:a[1]*255,b:a[2]*255,a:a.length>3?a[3]:1}}return null},
  over(t,u){const a=t.a+u.a*(1-t.a);if(!a)return {r:0,g:0,b:0,a:0};const f=k=>(t[k]*t.a+u[k]*u.a*(1-t.a))/a;return {r:f('r'),g:f('g'),b:f('b'),a}},
  bg(el){const L=[];for(let e=el;e&&e.nodeType===1;e=e.parentElement){const c=this.parse(getComputedStyle(e).backgroundColor);if(c&&c.a>0){L.push(c);if(c.a>=.999)break}}
    let col={r:0,g:0,b:0,a:1};for(let i=L.length-1;i>=0;i--)col=this.over(L[i],col);return col},
  lum(c){const f=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)},
  cr(a,b){const x=this.lum(a),y=this.lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)},
  m(el){const cs=getComputedStyle(el),bg=this.bg(el);let op=1;for(let e=el;e&&e.nodeType===1;e=e.parentElement)op*=+getComputedStyle(e).opacity;
    const f=this.parse(cs.color)||{r:0,g:0,b:0,a:1};f.a*=op;const fg=this.over(f,bg),size=parseFloat(cs.fontSize),w=parseInt(cs.fontWeight)||400;
    return {r:+this.cr(fg,bg).toFixed(2),large:size>=24||size>=18.66&&w>=700,need:size>=24||size>=18.66&&w>=700?3:4.5}},
  vis(el){const r=el.getBoundingClientRect();return r.width>2&&r.height>2&&getComputedStyle(el).visibility!=='hidden'},
  /* the worst element of a selector set: [{sel, r, need, txt}] */
  worst(sel,lim){const out=[];for(const el of [...document.querySelectorAll(sel)].filter(e=>this.vis(e)&&e.textContent.trim()).slice(0,lim||40)){const x=this.m(el);out.push({r:x.r,need:x.need,t:el.textContent.trim().slice(0,18)})}
    out.sort((a,b)=>a.r/a.need-b.r/b.need);return out[0]||null}}};
await p.evaluate(PROBE);
const STILL=()=>p.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});   /* measure settled colours, not a tab fade */
await STILL();

/* ---------- 1. default and fallback ---------- */
let st=await p.evaluate(()=>({ui:document.documentElement.dataset.ui,kv:KV.get('gl.ui'),pri:getComputedStyle(document.documentElement).getPropertyValue('--tm-pri').trim(),fall:uiPalette(UI_FALL.c1,UI_FALL.c2).pri}));
ok(st.ui==='team'&&!st.kv,`Team colors is the default with nothing stored (data-ui=${st.ui})`);
ok(st.pri===st.fall,`title screen wears the fallback palette (${st.pri})`);
await shot('P-title-team');

/* ---------- 2. palette math ---------- */
const pm=await p.evaluate(()=>{const L=genNCAALeague(),pairs=L.teams.map(t=>[t.abbr,t.c1,t.c2]).concat([['white/white','#FFFFFF','#FFFFFF'],['black/black','#000000','#000000'],['yellow/white','#FFFF00','#FFFFFF'],
    ['gold/navy','#FFC600','#002855'],['navy/navy','#00265D','#002E5C'],['red/green','#E8102A','#00843D'],['orange/purple','#F66733','#522D80'],['silver/grey','#C0C0C0','#A0A0A0'],['lime/magenta','#7FFF00','#FF00FF'],['bad input','nothing','#12'],['3-digit','#f80','#00f']]);
  const bad=[];for(const [a,c1,c2] of pairs){const P=uiPalette(c1,c2);
    for(const [k,x,y] of [['band',P.band,P.bInk],['band2',P.band2,P.bInk],['band3',P.band3,P.bInk],['pri',P.pri,P.pInk],['pri2',P.pri2,P.pInk],['acc on bg3',P.acc,P.bg3],['mute on bg3',P.mute,P.bg3],['ink on bg3',P.ink,P.bg3],['strip',P.strip,P.ink],['grey on strip',P.mute,P.strip],['you row',P.hl,P.ink],['grey on you row',P.mute,P.hl],['acc ink',P.acc,P.aInk]]){
      const r=uiCR(x,y);if(!(r>=4.5))bad.push(`${a} ${k} ${x}/${y} ${r.toFixed(2)}`)}}
  return {n:pairs.length,bad}});
ok(!pm.bad.length,`palette pairs reach 4.5:1 for ${pm.n} colour pairs (every program and extremes)${pm.bad.length?': '+pm.bad.slice(0,6).join('; '):''}`);

/* ---------- 3. eight schools, measured on the rendered hub ---------- */
await Q.startDynasty(p,'UGA');await p.evaluate(()=>{LG.event=null;try{KV.set('gl.tourDone','1')}catch(e){}});
for(const [tag,abbr,c1,c2] of TEAMS){
  const got=await p.evaluate(([abbr,c1,c2])=>{let t=LG.teams.find(x=>x.abbr===abbr&&x.id!==LG.user)||LG.teams.find(x=>x.id!==LG.user&&x.div==='FBS');t.c1=c1;t.c2=c2;takeJob(LG,t.id);LG.event=null;showHub('home');
    const cs=getComputedStyle(document.documentElement),P=uiPalette(c1,c2),v=k=>cs.getPropertyValue('--tm-'+k).trim();
    return {abbr:t.abbr,user:LG.user===t.id,band:v('band'),want:P.band,team:cs.getPropertyValue('--team').trim(),pri:P.pri,ui:document.documentElement.dataset.ui}},[abbr,c1,c2]);
  ok(got.user&&got.band===got.want&&got.team===got.pri&&got.ui==='team',`${tag} (${got.abbr} ${c1}/${c2}): job change repaints the theme (band ${got.band}, buttons ${got.team})`);
  const M={};
  const take=async(k,sel)=>{M[k]=await p.evaluate(s=>__C.worst(s),sel)};
  await take('tab labels','#tabs button span');await take('header band','#hubTop .ht-band :is(small,b,.nick,em)');await take('header strap','#hubTop .ht-sub :is(em,b,button)');
  await take('primary button','#hubBody .btn:not(.ghost):not(.light):not(.danger)');await take('card text','#hubBody .card :is(.note,.lrow,.eyebrow,.h2,small,b,td,th)');
  await p.evaluate(()=>{showHub('team')});await take('chips','#hubBody .chipbtn');await take('sub-tabs','#subtabs button');await take('roster rows','#hubBody .rrow :is(b,small,span)');
  await p.evaluate(()=>{showHub('settings')});await take('segments','#hubBody .seg:not(.tg) button');await take('settings text','#hubBody .sr-l');
  await p.evaluate(()=>{showHub('schedule')});await take('table rows','#hubBody :is(td,th)');
  const bad=Object.entries(M).filter(([k,x])=>!x||x.r<x.need);
  ok(!bad.length,`${tag}: ${Object.entries(M).map(([k,x])=>`${k} ${x?x.r:'none'}`).join(' · ')}${bad.length?'  ← '+bad.map(([k,x])=>`${k} ${x?x.r+' "'+x.t+'"':'missing'}`).join(', '):''}`);
  if(tag==='gold'||tag==='black')await p.evaluate(()=>showHub('home')),await shot('P-home-'+tag);
}

/* ---------- 4. the switch persists across a reload ---------- */
await p.evaluate(()=>{showHub('settings')});
ok(!!(await p.$('#lookCard #setUI button[data-v="broadcast"]')),'Settings › Look holds the Menu style control (#lookCard)');
await shot('P-look-team');
await p.click('#setUI button[data-v="broadcast"]');await p.waitForTimeout(150);
st=await p.evaluate(()=>{const u=T(LG.user),cs=getComputedStyle(document.documentElement);return {ui:document.documentElement.dataset.ui,kv:KV.get('gl.ui'),team:cs.getPropertyValue('--team').trim(),c1:u.c1,ink:cs.getPropertyValue('--btn-ink').trim(),want:inkOn(u.c1),
  pressed:document.querySelector('#setUI [aria-checked="true"]').dataset.v}});
ok(st.ui==='broadcast'&&st.kv==='broadcast'&&st.pressed==='broadcast',`Broadcast picked (data-ui=${st.ui}, stored ${st.kv})`);
ok(st.team===st.c1&&st.ink===st.want,`Broadcast keeps the raw school colours (--team ${st.team}, ink ${st.ink})`);
await shot('P-look-broadcast');
await p.evaluate(()=>saveNow(true));await p.reload();await p.waitForSelector('#slotGo-1',{timeout:15000});await p.evaluate(PROBE);await STILL();
st=await p.evaluate(()=>document.documentElement.dataset.ui);ok(st==='broadcast','Broadcast survives a reload (title screen)');
await p.click('#slotGo-1');await p.waitForTimeout(300);
st=await p.evaluate(()=>({ui:document.documentElement.dataset.ui,hub:!document.querySelector('#hub').hidden}));ok(st.ui==='broadcast'&&st.hub,'…and in the dynasty it opens');

/* ---------- 5. every hub tab, both styles, both orientations ---------- */
for(const [w,h] of [[390,844],[844,390]]){await p.setViewportSize({width:w,height:h});
  for(const sty of ['broadcast','team']){
    const r=await p.evaluate(sty=>{UI.set(sty);const out=[],before=window.__errN||0;
      for(const v of Object.keys(VIEWS)){if(v==='h2h'){try{showHub('h2h');const x=document.querySelector('#h2hX');if(!x||x.hidden||!x.children.length)out.push('h2h screen did not open');h2hSetClose()}catch(e){out.push('h2h '+e.message)}continue}   /* two players: its own screen over the hub */
        try{showHub(v);const hb=document.querySelector('#hubBody');if(!hb.children.length)out.push(v+' empty');
        const sw=document.querySelector('#hubScroll');if(sw&&sw.scrollWidth>sw.clientWidth+2)out.push(v+' scrolls sideways '+sw.scrollWidth+'>'+sw.clientWidth)}catch(e){out.push(v+' '+e.message)}}
      showHub('home');return {n:Object.keys(VIEWS).length,bad:out,ui:document.documentElement.dataset.ui}},sty);
    ok(!r.bad.length&&r.ui===sty,`${w}x${h} ${sty}: ${r.n} hub tabs render${r.bad.length?' · '+r.bad.join('; '):''}`);
  }
  if(w===844){await shot('L-home-team');await p.evaluate(()=>showHub('settings'));await shot('L-settings-team')}
}
await p.setViewportSize({width:390,height:844});

/* ---------- 6. live updates: title (fallback), another slot ---------- */
const s2=await p.evaluate(()=>{saveNow(true);showSlots();return document.querySelector('#slotNew-2')?1:0});
st=await p.evaluate(()=>({pri:getComputedStyle(document.documentElement).getPropertyValue('--tm-pri').trim(),fall:uiPalette(UI_FALL.c1,UI_FALL.c2).pri}));
ok(s2&&st.pri===st.fall,`back on the title screen the fallback palette returns (${st.pri})`);
await p.click('#slotNew-2');await p.waitForTimeout(150);
st=await p.evaluate(()=>({pri:getComputedStyle(document.documentElement).getPropertyValue('--tm-pri').trim(),fall:uiPalette(UI_FALL.c1,UI_FALL.c2).pri}));ok(st.pri===st.fall,'team picker before a pick: fallback palette');
await p.evaluate(()=>{const t=SETUP.L.teams.find(x=>x.abbr==='OSU')||SETUP.L.teams[3];openTeamDetail(t.id)});
st=await p.evaluate(()=>({band:getComputedStyle(document.documentElement).getPropertyValue('--tm-band').trim(),want:(()=>{const t=SETUP.L.teams.find(x=>x.abbr==='OSU')||SETUP.L.teams[3];return uiPalette(t.c1,t.c2).band})()}));
ok(st.band===st.want,`team detail previews that school's palette (${st.band})`);
await p.click('#coachHere');await p.waitForTimeout(300);await p.evaluate(()=>{for(let i=0;i<5;i++){const m=document.querySelector('#modal');if(m&&!m.hidden){const x=document.querySelector('#evX');if(x)x.click();else closeModal()}}});
const two=await p.evaluate(()=>{const u=T(LG.user),cs=getComputedStyle(document.documentElement);return {slot:SLOT,band:cs.getPropertyValue('--tm-band').trim(),want:uiPalette(u.c1,u.c2).band}});
ok(two.slot===2&&two.band===two.want,`new dynasty in slot 2 paints its school (${two.band})`);
await p.evaluate(()=>{saveNow(true);showSlots()});await p.click('#slotGo-1');await p.waitForTimeout(300);
const one=await p.evaluate(()=>{const u=T(LG.user),cs=getComputedStyle(document.documentElement);return {slot:SLOT,band:cs.getPropertyValue('--tm-band').trim(),want:uiPalette(u.c1,u.c2).band}});
ok(one.slot===1&&one.band===one.want&&one.band!==two.band,`loading slot 1 repaints to its school (${one.band})`);

console.log('FAILED',fails.length?fails:'none');
const all=errs.concat(fails);console.log('ERRORS',all.length?all.slice(0,20):'none');await b.close();process.exit(all.length?1:0)})();
