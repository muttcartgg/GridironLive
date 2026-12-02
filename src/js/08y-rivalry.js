/* =========================================================
   08y · Rivalry trophies (step 6A): the pack's rivalries (03c L.rivalries / L.rivRec) on screen.
     Pregame: a trophy-game card in the studio show (trophy, who holds it, the series in this dynasty, the last meetings)
              and the "Rivalry · …" / "Trophy game · …" tags on the hub's game card (03 gameFlags).
     Home:    a Rivalry Week banner in the week after Thanksgiving.
     After a win in a trophy game: the 08y-ceremony stage (winner's colours, confetti, the MVP) with a generic trophy
              (a walnut base, a brass plate, a silver column and a gold star; never a real trophy's design or a logo),
              its name on the banner: cerTrophyGo is wrapped and hands the stage a {kind:'rivalry'} show.
     Program: the Trophy Case: every rivalry of the user's school, the trophies held, the series in this dynasty.
   ========================================================= */
const RIV_SVG='<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M14 44h20M17 44v-6h14v6"/><path d="M21 38v-8h6v8"/><path d="M24 6l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="currentColor" fill-opacity=".25"/><path d="M16 30h16l-2-6H18z"/></svg>';
/* the user's rivalries, Thanksgiving-weekend and trophy games first */
function rivMine(L){if(!L||!Array.isArray(L.rivalries)||L.user==null)return [];
  return L.rivalries.map((r,k)=>({r,k})).filter(({r})=>r.a===L.user||r.b===L.user).sort((x,y)=>(y.r.tr?2:0)+(y.r.when==='last'?1:0)-(x.r.tr?2:0)-(x.r.when==='last'?1:0))}
function rivCardHTML(L,k){const r=L.rivalries[k],u=L.user,o=L.teams[r.a===u?r.b:r.a],h=rivHolder(L,k),R=L.rivRec&&L.rivRec[k];
  const held=h&&h.id===u,last=R&&R.m.length?R.m[R.m.length-1]:null,us=R&&R.w[u]||0,them=R&&R.w[o.id]||0;
  return `<div class="riv-tro${held?' won':''}">${RIV_SVG}<em>${esc(r.tr?'Trophy':'Rivalry')}</em><b>${esc(r.tr||r.n)}</b><div class="vs">${badge(o,'xs')}<span>vs ${esc(o.city)}</span></div>
    <small>${h?(held?'In your case':`Held by ${esc(h.city)}`):'Up for grabs'}${R&&R.m.length?` · you ${us}–${them}`:''}</small>${last?`<small>${last[0]}: ${esc(L.teams[last[1]].abbr)} ${last[2]}–${last[3]}${R.s>1?` · ${R.s} straight`:''}</small>`:''}</div>`}
/* the Trophy Case card (Program tab) */
function rivCaseHTML(){const L=LG;const mine=rivMine(L);if(!mine.length)return '';
  const held=mine.filter(({k})=>{const h=rivHolder(L,k);return h&&h.id===L.user&&L.rivalries[k].tr}).length,tro=mine.filter(({r})=>r.tr).length;
  return `<div class="card" id="rivCase"><div class="h2">Trophy Case</div><p class="note">${tro?`${held} of ${tro} rivalry trophies in your case.`:'Your rivalries.'} Series records count games in this dynasty.</p><div class="riv-case">${mine.map(({k})=>rivCardHTML(L,k)).join('')}</div></div>`}
if(typeof trophyCase==='function'){const _tc0=trophyCase;trophyCase=function(){let x='';try{x=rivCaseHTML()}catch(e){console.error(e)}return _tc0.apply(this,arguments)+x}}
/* Home: the Rivalry Week banner */
if(typeof hubHome==='function'){const _hh0=hubHome;hubHome=function(){const h=_hh0.apply(this,arguments);try{const L=LG;if(L&&L.phase==='regular'&&!L.rtg&&L.week===(L.R||13)-1&&L.weeks[L.week]&&L.weeks[L.week].kind==='reg'){
  const g=userGameThisWeek(),r=g?rivOf(L,g):null;return `<div class="riv-wk">${RIV_SVG.replace('<svg','<svg width="22" height="22"')}<span><b>Rivalry Week</b> · ${r?esc(r.tr?`the ${r.tr} is on the line`:r.n):'Thanksgiving weekend across the country'}</span></div>`+h}}catch(e){console.error(e)}return h}}
/* the studio pregame: a trophy-game card */
function rivPregameCard(){const g=S.game,L=LG,r=g&&L?rivOf(L,g):null;if(!r)return '';const k=g.rv,h=rivHolder(L,k),R=L.rivRec&&L.rivRec[k];
  const ms=R?R.m.slice(-3).reverse().map(([yr,w,ws,ls])=>`<div class="lrow"><span class="l"><span class="num">${yr}</span><span><b>${esc(L.teams[w].abbr)}</b> ${ws}–${ls}</span></span></div>`).join(''):'';
  return `<div class="card stv-card pg4 pg-riv"><div class="eyebrow">${r.tr?'Trophy game':'Rivalry game'}</div><div class="rt">${RIV_SVG}<div><b>${esc(r.tr||r.n)}</b><small>${esc(r.tr?r.n+' · ':'')}${h?esc(h.city)+' holds it':'Up for grabs'} · ${esc(rivSeries(L,k))}</small></div></div>${ms?`<div class="list" style="margin-top:6px">${ms}</div>`:''}</div>`}
if(typeof BC!=='undefined'){const _pre1=BC.pregame;BC.pregame=function(next){const r=_pre1.apply(this,arguments);try{const body=$('#studioBody'),c=rivPregameCard();if(body&&c&&!body.querySelector('.pg-riv')){const go=body.querySelector('.stv-grid');if(go)go.insertAdjacentHTML('beforebegin',c);else{const b=body.querySelector('#studioGo');if(b)b.insertAdjacentHTML('beforebegin',c)}}}catch(e){console.warn('rivalry pregame',e)}return r}}

/* ---------- the trophy presentation ---------- */
function rivCerInfo(g){const L=LG,r=g&&L?rivOf(L,g):null;if(!r||!r.tr||!S||!S.score||!(S.score[0]>S.score[1]))return null;
  /* the holder before this game: the engine records the result (finishWeek) before the presentation runs */
  const R=L.rivRec&&L.rivRec[g.rv],m=R&&R.m||[],mine=g._rvDone===L.season&&m.length&&m[m.length-1][0]===L.season,ph=mine?(m.length>1?m[m.length-2][1]:null):m.length?m[m.length-1][1]:null;
  const win=S.home,h=ph!=null?L.teams[ph]:null,kept=h&&h.id===win.id;
  return {kind:'rivalry',name:r.tr,round:'',paint:[],ez:'#14171c',ink:'#FFFFFF',edge:'#E8BE5A',year:L.season,neutral:!!g.neutral,
    banner:`${r.tr.toUpperCase()} · ${String(win.city||'').toUpperCase()}`,head:kept?'The trophy stays home':h?'The trophy is back':'Trophy won'}}
/* a generic trophy: walnut base, brass plate, silver column, gold ring and star */
function rivTrophyModel(sh,b,win){const G=new THREE.Group(),env=typeof g3EnvTex==='function'?g3EnvTex(G3.env?G3.env.stage:'day'):null;
  const wood=cerMat(sh,{color:'#4a2c1a',roughness:.55,metalness:.05}),brass=cerMat(sh,{color:'#c9a24b',metalness:.85,roughness:.3,envMap:env,emissive:'#6b4f12',emissiveIntensity:.4}),
    silver=cerMat(sh,{color:'#dfe4ea',metalness:.8,roughness:.22,envMap:env,emissive:'#5d636b',emissiveIntensity:.35}),gold=cerMat(sh,{color:'#E7B94E',metalness:.85,roughness:.25,envMap:env,emissive:'#7a5314',emissiveIntensity:.45}),
    col=cerMat(sh,{color:win.c1,roughness:.45,metalness:.2});
  const add=(geo,m,x,y,z,rx,ry,rz)=>{const o=new THREE.Mesh(geo,m);o.position.set(x||0,y||0,z||0);o.rotation.set(rx||0,ry||0,rz||0);o.castShadow=true;o.receiveShadow=true;G.add(o);return o};
  add(new THREE.BoxGeometry(1.1,.28,.8),wood,0,.14);add(new THREE.BoxGeometry(.9,.24,.62),wood,0,.4);add(new THREE.BoxGeometry(.56,.13,.02),brass,0,.4,.315);
  add(new THREE.BoxGeometry(.92,.05,.64),col,0,.545);
  add(new THREE.CylinderGeometry(.13,.2,1.05,6),silver,0,1.1);add(new THREE.TorusGeometry(.3,.045,10,36),gold,0,1.72,0,Math.PI/2);
  const sp=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,rr=i%2?.13:.32;sp[i?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr)}sp.closePath();
  const st=add(new THREE.ExtrudeGeometry(sp,{depth:.08,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1}),gold,0,2.1,-.05);st.userData.spin=1;
  return G}
if(typeof cerTrophy==='function'){const _ct0=cerTrophy;cerTrophy=function(sh,b,win){return b&&b.kind==='rivalry'?rivTrophyModel(sh,b,win):_ct0.apply(this,arguments)}}
if(typeof cerTrophyGo==='function'){const _ctg0=cerTrophyGo;cerTrophyGo=function(g,done){let b=null;try{b=rivCerInfo(g)}catch(e){b=null}if(!b)return _ctg0.apply(this,arguments);
  const bi=cerBowlInfo;cerBowlInfo=x=>x===g||x==null?b:bi(x);try{return _ctg0(g,done)}finally{cerBowlInfo=bi}}}
