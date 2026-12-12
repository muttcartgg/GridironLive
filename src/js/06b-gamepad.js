/* =========================================================
   06b · Controllers, played like a console college game (step 7D). Polled once per frame (09-main) from the Web Gamepad
   API; the iOS shell also forwards GCController state as window.__NATIVE_PAD__ = {b:[18 buttons, standard order + 17
   touchpad], a:[lx,ly,rx,ry], k:'DualSense'} (used when the web API shows no pad; its touchpad bit and product category
   are merged in when it does, so a controller never counts twice). Glyphs: PlayStation by default, Xbox when the pad says
   so (Gamepad id / productCategory) or Settings › Controller › Button glyphs. Button names below are PlayStation's;
   PB uses the standard-mapping slots (A=✕ B=○ X=□ Y=△ LB=L1 RB=R1 LT=L2 RT=R2).
   AT THE LINE (offense)  ✕ snap · □ audible (✕ ○ □ △ or the d-pad pick one of the four slots, 10d audSlots) · △ hot route
     and ○ motion (press the receiver's button, then pick from 10d's hot-route bar) · R1 protection (slide left / right,
     max protect, RB chip) · L1 hard count · R2 kill call · d-pad ↑ Adjust · L2 change the play · touchpad timeout.
   QB  a button floats over each receiver (✕ ○ □ △ R1, padMen: X Z H Y R): press = touch pass, hold = bullet,
     L1 + button = lob, L2 + button = low, R2 scramble, R3 throw it away, a right-stick flick throws that way.
   BALL CARRIER  R2 sprint (faster, burns stamina; the DualSense trigger stiffens as he tires) · right stick ↔ juke,
     ↑ truck, a half turn spins · ○ spin · △ hurdle · □ dive (the QB slides) · R1 stiff arm · L1 protect the ball ·
     ✕ burst · L2 pitch on options. Moves keep 05c's cooldowns.
   DEFENSE  line: ○ switch (nearest the ball, then cycles; tilt the left stick to pick a direction) · □ coordinator's
     picks (05j call sheet) · △ defensive Adjust (#dadjMenu) · R1 line shift · L1 linebacker shift. Live: ○ switch ·
     ✕ tackle · □ dive tackle or swat · △ play the ball · R1 strip · R2 sprint · right stick flick ↑ hit stick.
   MENUS  every layer in PAD_LAYERS: d-pad / left stick move the focus ring, ✕ selects, ○ backs out or closes,
     L1 / R1 switch tabs (hub views, call-sheet tabs, Playbook filters, creator players), L2 / R2 page, right stick scrolls.
   Touch keeps working: the first touch hides the controller UI (glyph hints, legend, focus ring) and brings back the
   on-screen buttons; the next press brings the controller UI back. PAD.log keeps the last actions (QA).
   Two players (10f): padPoll runs once per controller with that pad's PAD state swapped in; meOff() is "this pad's
   player is on offense" (uOff() with one player).
   ========================================================= */
const PB={A:0,B:1,X:2,Y:3,LB:4,RB:5,LT:6,RT:7,SEL:8,START:9,L3:10,R3:11,UP:12,DOWN:13,LEFT:14,RIGHT:15,HOME:16,TP:17};
const PAD={on:false,act:false,prev:[],hT:[],kind:'ps',focus:null,layer:null,used:0,rep:-1,repT:0,pick:null,aud:0,thr:null,rs:null,flick:false,
  spr:false,sprP:null,ballT:0,cyc:0,lt:0,trig:-9,trigT:0,nsig:'',legK:'',tickT:0,log:[]};
const PAD_HOLD=220;   // ms: a receiver's button held this long throws a bullet
const PAD_RK=['A','B','X','Y','RB'],PAD_KEYS=['X','Z','H','Y','R'];
const padSet=(k,d)=>{const s=typeof LG!=='undefined'&&LG&&LG.settings;return s&&s[k]!=null?s[k]:d};
const padGS=()=>{const g=padSet('padGlyph','auto');return g==='ps'||g==='xb'?g:PAD.kind||'ps'};
function padLog(s){PAD.log.push(s);if(PAD.log.length>120)PAD.log.shift()}
/* Xbox pads say so in their id / category; DualSense, DualShock, MFi and anything else get PlayStation glyphs */
const padKindOf=(id,k)=>/xbox|045e|microsoft|xinput/i.test(String(k||'')+' '+String(id||''))?'xb':'ps';
function padState(){
  let gp=null;try{const l=navigator.getGamepads?navigator.getGamepads():[];for(const g of l||[])if(g&&g.connected!==false&&g.buttons&&g.buttons.length){gp=g;break}}catch(e){}
  const n=window.__NATIVE_PAD__,nOK=!!(n&&Array.isArray(n.b)),b=[];
  if(gp){for(let i=0;i<18;i++){const x=gp.buttons[i];b.push(x&&(x.pressed||x.value>.5)?1:0)}if(nOK&&n.b[17])b[17]=1;
    return {b,a:[0,1,2,3].map(i=>+gp.axes[i]||0),id:gp.id||'',k:nOK&&n.k||''}}
  if(nOK){for(let i=0;i<18;i++)b.push(n.b[i]?1:0);return {b,a:Array.isArray(n.a)?[0,1,2,3].map(i=>+n.a[i]||0):[0,0,0,0],id:'',k:n.k||'',nat:1}}
  return null;
}
/* radial deadzone (Settings › Controller › Stick deadzone), rescaled so the travel past it is 0..1 */
function padDZ(x,y){const dz=clamp(+padSet('padDz',.18)||.18,.05,.4),m=hyp(x,y);if(m<=dz)return [0,0,0];const k=Math.min(1,(m-dz)/(1-dz));return [x/m*k,y/m*k,k]}

/* ---------- glyphs ---------- */
const PG_T={ps:{A:'✕',B:'○',X:'□',Y:'△',LB:'L1',RB:'R1',LT:'L2',RT:'R2',L3:'L3',R3:'R3',START:'Options',SEL:'Create',TP:'Touchpad',LS:'L',RS:'R'},
  xb:{A:'A',B:'B',X:'X',Y:'Y',LB:'LB',RB:'RB',LT:'LT',RT:'RT',L3:'LS',R3:'RS',START:'Menu',SEL:'View',TP:'View',LS:'L',RS:'R'}};
const PG_COL={ps:{A:'#8DB6FF',B:'#FF7C86',X:'#F4A3D8',Y:'#4FE0BE'},xb:{A:'#6CCB4D',B:'#F0605A',X:'#4AA3F0',Y:'#F4C84A'}};
const PG_NM={A:'Cross',B:'Circle',X:'Square',Y:'Triangle'};
const PG_SVG={A:'<path d="M7.6 7.6l8.8 8.8M16.4 7.6l-8.8 8.8"/>',B:'<circle cx="12" cy="12" r="5.4"/>',X:'<rect x="7" y="7" width="10" height="10" rx=".8"/>',Y:'<path d="M12 6.4 17.9 16.6H6.1z"/>'};
const PG_DIR={UP:'M9.5 3h5v6.5h-5z',DOWN:'M9.5 14.5h5V21h-5z',LEFT:'M3 9.5h6.5v5H3z',RIGHT:'M14.5 9.5H21v5h-6.5z'};
/* one button as inline HTML (a dark key with the shape, letter or label); title for screen readers */
function pgHTML(k){
  const g=padGS(),t=(PG_T[g]||PG_T.ps)[k]||k;
  if(PG_SVG[k]&&g==='ps')return `<i class="gp gp-f gp-${k}" role="img" aria-label="${PG_NM[k]}"><svg viewBox="0 0 24 24">${PG_SVG[k]}</svg></i>`;
  if(PG_SVG[k])return `<i class="gp gp-f gp-x gp-${k}" role="img" aria-label="${k}">${k}</i>`;
  if(PG_DIR[k]||k==='DPAD')return `<i class="gp gp-dp" role="img" aria-label="D-pad${PG_DIR[k]?' '+k.toLowerCase():''}"><svg viewBox="0 0 24 24"><path class="dp" d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z"/>${PG_DIR[k]?`<path class="on" d="${PG_DIR[k]}"/>`:''}</svg></i>`;
  if(k==='LS'||k==='RS')return `<i class="gp gp-st" role="img" aria-label="${k==='LS'?'Left':'Right'} stick"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.2"/><circle class="on" cx="12" cy="12" r="3.6"/></svg><b>${t}</b></i>`;
  if(k==='TP'&&g==='ps')return `<i class="gp gp-tp" role="img" aria-label="Touchpad"><svg viewBox="0 0 30 18"><rect x="1.5" y="2" width="27" height="14" rx="3"/></svg></i>`;
  if(k==='START')return `<i class="gp gp-sm" role="img" aria-label="${t}"><svg viewBox="0 0 24 24"><path d="M6 8h12M6 12h12M6 16h12"/></svg></i>`;
  return `<i class="gp gp-sh" role="img" aria-label="${t}">${t}</i>`;
}
/* the same key on a canvas (receiver icons): a dark disc, an openness ring and the shape in its colour */
function pgDraw(c,k,x,y,r,ring,hi){
  const g=padGS(),col=(PG_COL[g]||PG_COL.ps)[k]||'#F2F1EC',t=(PG_T[g]||PG_T.ps)[k]||k;
  c.save();c.beginPath();c.arc(x,y,r+(hi?2:0),0,7);c.fillStyle='rgba(12,13,15,.92)';c.fill();c.lineWidth=hi?3.5:2.6;c.strokeStyle=ring||'rgba(255,255,255,.55)';c.stroke();
  if(PG_SVG[k]&&g==='ps'){const s=r*.44;c.strokeStyle=col;c.lineWidth=Math.max(2,r*.17);c.lineCap='round';c.lineJoin='round';c.beginPath();
    if(k==='A'){c.moveTo(x-s,y-s);c.lineTo(x+s,y+s);c.moveTo(x+s,y-s);c.lineTo(x-s,y+s)}
    else if(k==='B')c.arc(x,y,s*1.05,0,7);
    else if(k==='X')c.rect(x-s*.92,y-s*.92,s*1.84,s*1.84);
    else{c.moveTo(x,y-s*1.08);c.lineTo(x+s*1.08,y+s*.78);c.lineTo(x-s*1.08,y+s*.78);c.closePath()}
    c.stroke()}
  else{c.fillStyle=col;c.font=`800 ${Math.round(r*(t.length>1?.82:1.1))}px "Barlow Semi Condensed",-apple-system,system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y+.5)}
  c.restore();
}

/* ---------- controller vs touch: the controller UI shows while the pad is in use, a touch brings back the touch UI ---------- */
function padUse(on){if(PAD.act===on)return;PAD.act=on;const r=document.documentElement;r.classList.toggle('pad-on',on);
  if(!on){padFocus(null);PAD.layer=null;PAD.pick=null;padAudEnd();padLeg('');if(stick&&stick.pad)stick=null}else padHints()}
addEventListener('pointerdown',()=>{if(PAD.act)padUse(false)},true);

/* ---------- menus: the focus ring ---------- */
const PAD_LAYERS=['#modal','#pausem','#hcer','#hsTrk','#ssShow','#cfpShow','#pcx','#uniRev','#celebSheet','#opt','#hotBar','#adjMenu','#dadjMenu','#call','#snapBar','#dsnapBar','#card','#post','#studio','#hub','#setup'];
const padVis=e=>!!e&&!e.hidden&&e.getClientRects().length>0;
const padVisEl=e=>!!e&&e.isConnected&&!e.closest('[hidden]')&&(e.offsetWidth>0||e.offsetHeight>0);
function padLayer(){for(const s of PAD_LAYERS){const e=$(s);if(padVis(e))return e}return null}
function padEls(L){return [...L.querySelectorAll('button,select,input:not([type=hidden]):not([type=file]),summary,[data-pid],.tp,label.btn')].filter(e=>!e.disabled&&padVisEl(e)&&getComputedStyle(e).visibility!=='hidden')}
function padFocus(e,noScroll){if(PAD.focus&&PAD.focus!==e)PAD.focus.classList.remove('padfocus');PAD.focus=e||null;if(e){e.classList.add('padfocus');if(!noScroll)try{e.scrollIntoView({block:'nearest',inline:'nearest'})}catch(_){}}}
/* the button a layer starts on */
const PAD_PREF={call:'#callRow .cp,#callRow [data-coach],#callRow [data-dc]',pausem:'#resume',opt:'#optRow button',post:'#postGo',hotBar:'[data-r],[data-m]',adjMenu:'[data-au]:not([disabled])',
  dadjMenu:'[data-a],[data-g]',snapBar:'#snapGo',dsnapBar:'#dsnapAdj',card:'#dcGo',pcx:'#pcxP button',hub:'#hubBody button,#hubBody select',cfpShow:'#cfpSkip',ssShow:'#ssNext',hsTrk:'#hsX',hcer:'#hcSkip'};
function padDefault(L){const els=padEls(L),pref=PAD_PREF[L.id];if(pref)for(const sel of pref.split(','))for(const e of L.querySelectorAll(sel))if(els.includes(e))return e;return els[0]||null}   // the preference order, then the page order
/* d-pad: the nearest button in that direction (straight lines favoured), dir 0 up 1 down 2 left 3 right */
function padMove(dir){
  const L=PAD.layer;if(!L)return;const els=padEls(L);if(!els.length)return;
  const cur=PAD.focus&&els.includes(PAD.focus)?PAD.focus:null;if(!cur)return padFocus(padDefault(L));
  const r=cur.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null,bs=1e9;
  for(const e of els){if(e===cur)continue;const q=e.getBoundingClientRect(),dx=q.left+q.width/2-cx,dy=q.top+q.height/2-cy;
    const main=dir===0?-dy:dir===1?dy:dir===2?-dx:dx,off=dir<2?Math.abs(dx):Math.abs(dy);if(main<=4)continue;const s=main+off*2.2;if(s<bs){bs=s;best=e}}
  if(best){padFocus(best);try{haptic('selection')}catch(e){}}
}
function padRange(e,d){const st=+e.step||1,v=clamp((+e.value||0)+d*st,+e.min||0,+e.max||100);e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}
function padSelect(e,d){const n=e.options.length;if(!n)return;e.selectedIndex=(e.selectedIndex+d+n)%n;e.dispatchEvent(new Event('change',{bubbles:true}))}
function padPress(f){
  if(f.matches('input[type=text],input[type=search],input:not([type])'))return f.focus();
  if(f.tagName==='SELECT')return padSelect(f,1);
  if(f.matches('input[type=range]'))return padRange(f,1);
  f.click();
}
function padScroller(L){
  let e=PAD.focus&&L.contains(PAD.focus)?PAD.focus.parentElement:null;
  while(e&&e!==L.parentElement){const cs=getComputedStyle(e);if(/(auto|scroll)/.test(cs.overflowY)&&e.scrollHeight>e.clientHeight+4)return e;e=e.parentElement}
  for(const s of ['#hubScroll','.cs-scroll','.scroll','.pcx-panel','.ss-stage','.cfps-body']){const x=L.querySelector(s);if(x&&x.scrollHeight>x.clientHeight+4)return x}
  return L.scrollHeight>L.clientHeight+4?L:null;
}
function padPage(L,d){const sc=padScroller(L);if(!sc)return;sc.scrollTop+=d*sc.clientHeight*.8;padLog('page');
  const r=sc.getBoundingClientRect(),vis=padEls(L).filter(e=>{if(!sc.contains(e))return false;const q=e.getBoundingClientRect();return q.top>=r.top-2&&q.bottom<=r.bottom+2});
  if(vis.length)padFocus(d>0?vis[0]:vis[vis.length-1],true)}
function padHubGo(v){padLog('hub:'+v);const go=()=>{showHub(v);$('#hubScroll').scrollTop=0};if(v!==TAB&&typeof tvWipe==='function')tvWipe('tab',go);else go()}
/* L1 / R1: the layer's tabs */
function padTabs(L,d){
  const cyc=sel=>{const t=[...L.querySelectorAll(sel)].filter(padVisEl);if(!t.length)return false;const i=t.findIndex(x=>x.getAttribute('aria-pressed')==='true');const n=t[((i<0?0:i+d)+t.length)%t.length];
    if(n){n.click();padLog('tab:'+(n.dataset.tab||n.dataset.pr||n.dataset.sel||n.id||''));return true}return false};
  const id=L.id;
  if(id==='call'){if(meOff())cyc('[data-tab]');else cyc('[data-pr]');return}
  if(id==='pcx'){cyc('[data-sel]');return}
  if(id==='ssShow'){const b=$(d>0?'#ssNext':'#ssPrev');if(b)b.click();return}
  if(id==='hub'&&typeof TABS!=='undefined'){
    if(TAB==='playbook'){const t=[...L.querySelectorAll('[data-pf]')].filter(padVisEl),i=t.findIndex(x=>x.getAttribute('aria-pressed')==='true'),j=i+d;if(t.length&&i>=0&&j>=0&&j<t.length){t[j].click();padLog('filter:'+t[j].dataset.pf);return}}
    const list=TABS.map(x=>x[0]).filter(v=>!(LG&&LG.rtg&&(v==='recruit'||v==='program'))),i=list.indexOf(TAB);padHubGo(list[(i+d+list.length)%list.length]);return}
  const t=L.querySelector('[role=tablist]');if(t){const bs=[...t.querySelectorAll('[role=tab]')].filter(padVisEl),i=bs.findIndex(x=>x.getAttribute('aria-selected')==='true');const n=bs[(i+d+bs.length)%bs.length];if(n)n.click()}
}
/* ○: back out of (or close) the layer */
function padBack(L){
  const id=L.id,click=s=>{const e=L.querySelector(s)||$(s);if(e&&padVisEl(e)){e.click();return true}return false};padLog('back:'+id);
  if(id==='modal')return closeModal();
  if(id==='pausem')return click('#resume');
  if(id==='adjMenu'){if(S.adjV==='aud'){S.adjV='';adjRender();return}return adjClose()}
  if(id==='dadjMenu'){if(S.dsel){S.dsel=null;S.dpick=null;return dadjRender()}return dadjClose()}
  if(id==='hotBar'){L.hidden=true;return}
  if(id==='celebSheet'){L.hidden=true;return}
  if(id==='pcx')return click('#pcxX');
  if(id==='cfpShow')return click('#cfpSkip');
  if(id==='cfe')return click('#cfeX');   /* 04m CFP editor sheet: ○ cancels */
  if(id==='ssShow')return click('#ssSkip');
  if(id==='hsTrk')return click('#hsX');
  if(id==='hcer')return click('#hcSkip');
  if(id==='call'){
    if(S.killArm){S.killArm=0;S.killA=null;renderCall();return}
    if(S.phase==='presnap'&&!meOff()&&S.defCall&&typeof dbarShow==='function'&&S.dd&&typeof ddCur==='function'&&ddCur()){$('#call').hidden=true;dbarShow();aiSnapT=.9;return}   // back to the line with the call you had
    return}
  if(id==='hub'){if(typeof TAB!=='undefined'&&TAB!=='home')padHubGo('home');return}
  const g=[...L.querySelectorAll('button')].find(e=>padVisEl(e)&&/^(back|close|done|skip|cancel|not now|×|✕)$/i.test((e.getAttribute('aria-label')||e.textContent||'').trim()));if(g)g.click();
}
function padMenu(I,L){
  const {dn,b,lx,ly,lm,rx,ry,rm,now}=I;
  if(L!==PAD.layer){PAD.layer=L;padFocus(padDefault(L))}
  else if(!PAD.focus||!L.contains(PAD.focus)||!padVisEl(PAD.focus)||PAD.focus.disabled)padFocus(padDefault(L),true);
  if(L.id==='adjMenu'&&PAD.aud)return padAudMenu(I,L);
  if(PAD.aud&&L.id!=='adjMenu')padAudEnd();
  let held=-1;[PB.UP,PB.DOWN,PB.LEFT,PB.RIGHT].forEach((k,i)=>{if(b[k])held=i});
  if(held<0&&lm>.55)held=Math.abs(ly)>Math.abs(lx)?(ly<0?0:1):(lx<0?2:3);
  const f=PAD.focus;
  if(L.id==='dadjMenu'&&padDadj(I))return;
  if(held>=0){const first=held!==PAD.rep;if(first||now>PAD.repT){PAD.repT=now+(first?380:120);PAD.rep=held;
      if(f&&f.matches('input[type=range]')&&held>=2)padRange(f,held===3?1:-1);
      else if(f&&f.tagName==='SELECT'&&held>=2)padSelect(f,held===3?1:-1);
      else padMove(held)}}else PAD.rep=-1;
  if(dn(PB.A)){if(f&&f.isConnected){padLog('click:'+(f.id||f.dataset.dc||f.dataset.pid||f.dataset.tab||f.textContent.trim().slice(0,18)));padPress(f)}else padFocus(padDefault(L));return}
  if(dn(PB.B))return padBack(L);
  if(dn(PB.LB)||dn(PB.RB))return padTabs(L,dn(PB.RB)?1:-1);
  if(dn(PB.LT)||dn(PB.RT))return padPage(L,dn(PB.RT)?1:-1);
  if(L.id==='call'&&meOff()&&dn(PB.Y)){const c=L.querySelector('[data-coach]');if(c){padLog('coach');c.click()}return}
  if(rm>.15){const sc=padScroller(L);if(sc)sc.scrollTop+=ry*20*rm}
}

/* ---------- at the line: offense ---------- */
/* the five receivers and their buttons (X Z H Y R → ✕ ○ □ △ R1; blockers keep theirs but show none after the snap) */
function padMen(pre){
  if(!OFF||!OFF.length||!Q)return [];const el=OFF.filter(p=>eligible(p)&&p!==Q&&(pre||!p.blocker));
  const ord=[...PAD_KEYS.map(k=>KP[k]).filter(p=>p&&OFF.includes(p)&&eligible(p)&&p!==Q),...OFF.filter(p=>eligible(p)&&p!==Q&&!PAD_KEYS.some(k=>KP[k]===p))];
  const out=[];ord.slice(0,5).forEach((p,i)=>{if(el.includes(p))out.push([p,PAD_RK[i]])});return out;
}
function padLineOff(I,L){
  const {dn,now}=I;
  if(PAD.pick)return padPickRcv(I);
  if(L){if(L!==PAD.layer){PAD.layer=L;padFocus($('#snapGo'))}
    if(dn(PB.LEFT)||dn(PB.RIGHT)){const els=padEls(L),i=els.indexOf(PAD.focus);padFocus(els[clamp((i<0?els.length-1:i)+(dn(PB.RIGHT)?1:-1),0,els.length-1)]);return}
    if(dn(PB.A)){const f=PAD.focus&&L.contains(PAD.focus)&&padVisEl(PAD.focus)?PAD.focus:$('#snapGo');padLog(f.id==='snapGo'?'snap':'click:'+f.id);f.click();padFocus(null);return}}
  else if(dn(PB.A)&&padVis($('#snapGo'))){padLog('snap');$('#snapGo').click();return}
  if(!S.pc||S.phase!=='presnap')return;
  if(dn(PB.UP)){padLog('adjust');adjToggle();PAD.layer=null;return}
  if(dn(PB.LT)){padLog('change');$('#snapBack').click();return}
  if(dn(PB.X))return padAud();
  if(dn(PB.Y))return padPickStart('hot');
  if(dn(PB.B))return padPickStart('mo');
  if(dn(PB.RB))return padProt();
  if(dn(PB.LB)){S.hard=!S.hard;toast(S.hard?'Hard count on this snap':'Normal cadence');haptic('light');padLog('hard');return}
  if(dn(PB.RT)){if(S.kill&&S.kill!==S.pc&&typeof killNow==='function'){padLog('kill');killNow()}else toast('No kill call · set one on the call sheet');return}
}
function padPickStart(k){if(!padMen(true).length)return;PAD.pick={k};padLog('pick:'+k);haptic('light');PAD.legK='';
  hint('')}   // the legend says it: press the receiver's button
function padPickRcv(I){
  const {dn}=I;if(dn(PB.LT)||S.phase!=='presnap'||!S.pc){PAD.pick=null;hint('');return}
  for(const [p,k] of padMen(true)){if(!dn(PB[k]))continue;const kind=PAD.pick.k;PAD.pick=null;hint('');padLog((kind==='hot'?'hotman:':'moman:')+p.key);showHot(p);
    const bar=$('#hotBar');if(!padVis(bar))return;PAD.layer=bar;padFocus(bar.querySelector(kind==='hot'?'[data-r]':'[data-m]:not([disabled])')||bar.querySelector('[data-r],[data-m]:not([disabled])')||bar.querySelector('button'));return}
}
/* □: the four audible slots; ✕ ○ □ △ (or the d-pad's ↓ → ← ↑, same diamond) pick one */
function padAud(){
  if(!S.pc)return;const m=$('#adjMenu');S.adjV='';if(m.hidden)adjToggle();else adjRender();if(m.hidden)return;
  PAD.aud=1;document.documentElement.classList.add('pad-aud');padLog('audible');padAudMark();PAD.layer=m;
  const f=m.querySelector('.adj-aud [data-au]:not([disabled])');if(f)padFocus(f);
}
function padAudMark(){const m=$('#adjMenu');if(!m)return;const g=padGS();
  [...m.querySelectorAll('.adj-aud > button')].forEach((b,i)=>{const k=PAD_RK[i];if(!k||k==='RB')return;let h=b.querySelector(':scope > .gph-aud');if(h&&h.dataset.k===k+g)return;if(h)h.remove();b.insertAdjacentHTML('afterbegin',`<i class="gph-aud" data-k="${k+g}" aria-hidden="true">${pgHTML(k)}</i>`)})}
function padAudEnd(){if(!PAD.aud)return;PAD.aud=0;document.documentElement.classList.remove('pad-aud')}
function padAudMenu(I,L){
  const {dn}=I;if(S.adjV==='aud'){padAudEnd();return}padAudMark();
  const slots=[...L.querySelectorAll('.adj-aud > button')],keys=[[PB.A,PB.DOWN],[PB.B,PB.RIGHT],[PB.X,PB.LEFT],[PB.Y,PB.UP]];
  for(let i=0;i<4;i++){if(!dn(keys[i][0])&&!dn(keys[i][1]))continue;const s=slots[i];
    if(s&&!s.disabled&&s.dataset.au!=null){padLog('aud:'+i);s.click();padAudEnd();adjClose();PAD.layer=null}else haptic('error');return}
  if(dn(PB.LT)||dn(PB.RT)||dn(PB.LB)||dn(PB.RB)){padAudEnd();adjClose();PAD.layer=null;padLog('aud:back')}
}
/* R1: base → slide left → slide right → max protect → RB chip */
function padProt(){
  const pc=S.pc;if(!pc||pc.cat!=='pass'){toast('Protections are for pass plays');return}
  const pr=S.prot||(S.prot={max:0,chip:0,hot:''}),cur=pr.max?3:pr.chip?4:S.slide<0?1:S.slide>0?2:0,nx=(cur+1)%5;
  S.slide=nx===1?-1:nx===2?1:0;pr.max=nx===3?1:0;pr.chip=nx===4?1:0;
  toast(['Base protection','Slide protection left','Slide protection right','Max protect · TE and RB stay in','RB chips the edge, then releases'][nx]);haptic('light');padLog('prot:'+nx);
  const m=$('#adjMenu');if(m&&!m.hidden)adjRender();
}

/* ---------- at the line: defense ---------- */
function padLineDef(I,L){
  const {dn}=I;
  if(L){if(L!==PAD.layer){PAD.layer=L;padFocus($('#dsnapAdj'))}
    if(dn(PB.LEFT)||dn(PB.RIGHT)){const els=padEls(L),i=els.indexOf(PAD.focus);padFocus(els[clamp((i<0?els.length-1:i)+(dn(PB.RIGHT)?1:-1),0,els.length-1)]);return}
    if(dn(PB.A)&&PAD.focus&&L.contains(PAD.focus)&&padVisEl(PAD.focus)){padLog('click:'+PAD.focus.id);PAD.focus.click();return}}
  if(dn(PB.B))return padSwitchPre(I);
  if(dn(PB.X)){padLog('dpicks');const b=$('#dsnapBack');if(padVis(b))b.click();else if($('#call').hidden&&typeof renderDefCall==='function')renderDefCall();PAD.layer=null;return}
  if(dn(PB.Y)){padLog('dadj');const b=$('#dsnapAdj');if(padVis(b)){b.click();PAD.layer=null}return}
  if(dn(PB.RB)||dn(PB.LB))return padDShift(dn(PB.RB)?'line':'lb');
}
/* ○ at the line: the man nearest the ball first, then the next nearest (or the nearest man the left stick points at) */
function padSwitchPre(I){
  if(S.auto&&typeof AUTO!=='undefined'&&AUTO.exempt!=null)return;const cur=S.ctrl,now=I.now;let best=null;
  if(I.lm>.45&&cur){let bs=1e9;for(const d of DEF){if(d===cur)continue;const dx=d.x-cur.x,dy=d.y-cur.y,dist=hyp(dx,dy)||1,c=(dx*I.lx+dy*I.ly)/dist;if(c<.45)continue;const s=dist*(2.2-c);if(s<bs){bs=s;best=d}}}
  if(!best){const l=DEF.slice().sort((a,b)=>hyp(a.x-S.los,a.y-S.ballY)-hyp(b.x-S.los,b.y-S.ballY)),i=l.indexOf(cur);best=now-PAD.cyc>2200&&l[0]!==cur?l[0]:l[(i+1)%l.length]}
  PAD.cyc=now;if(best&&best!==cur){switchDefender(best);padLog('switch')}
}
/* the defensive Adjust menu (05j): □ opens your man's job menu, L1 / R1 switch the man; after "Man…" the receivers wear
   their buttons and pressing one is the man to cover (L2 backs out) — the controller's version of the taps */
function padDadj(I){
  const {dn}=I;
  if(S.dpick){for(const [p,k] of padMen(true)){if(!dn(PB[k]))continue;const dd=ddInit();dd.asg[S.dpick]={k:'man',tgt:p.key};S.dpick=null;haptic('light');toast(`Man on #${p.num} ${p.pl.last}`);padLog('dman:'+p.key);dRe();return true}
    if(dn(PB.LT)){S.dpick=null;dadjRender();return true}return dn(PB.UP)||dn(PB.DOWN)||dn(PB.LEFT)||dn(PB.RIGHT)?false:true}
  if(dn(PB.X)&&S.ctrl){S.dsel=S.ctrl.key;S.dpick=null;padLog('djob');dadjRender();PAD.focus=null;return true}
  if(dn(PB.LB)||dn(PB.RB)){padSwitchPre(I);if(S.dsel&&S.ctrl){S.dsel=S.ctrl.key;dadjRender()}return true}
  return false;
}
/* R1 line: base → shift strong → shift weak → pinch → spread · L1 linebackers: base → crash → walk up → back off (05j) */
function padDShift(k){
  if(typeof ddInit!=='function'||typeof dRe!=='function')return;const dd=ddInit();
  if(k==='line'){const seq=[[0,0],[1,0],[-1,0],[0,'pinch'],[0,'spread']],i=seq.findIndex(([s,w])=>s===(dd.sh||0)&&w===(dd.w||0)),j=(i+1)%seq.length;dd.sh=seq[j][0];dd.w=seq[j][1];
    toast(['Line · base','Line shift strong','Line shift weak','Line pinch','Line spread'][j])}
  else{const seq=[0,'crash','up','off'],j=(Math.max(0,seq.indexOf(dd.lb||0))+1)%seq.length;dd.lb=seq[j];toast(['Linebackers · base','Linebackers crash','Linebackers walk up','Linebackers back off'][j])}
  haptic('light');padLog('dshift:'+k);dRe();
}

/* ---------- live play ---------- */
const padQB=()=>S.phase==='live'&&typeof arcQB==='function'&&arcQB();
function padThrow(r,mode){
  if(!r||!padQB())return;const bullet=mode==='bullet'||mode==='low',lob=mode==='lob',thr=Q.pl.thr;
  let tx=r.x,ty=r.y,T=flightT(hyp(r.x-Q.x,r.y-Q.y),bullet,lob,thr);
  for(let i=0;i<3;i++){tx=r.x+(r.vx||0)*T*.92;ty=r.y+(r.vy||0)*T*.92;T=flightT(hyp(tx-Q.x,ty-Q.y),bullet,lob,thr)}
  if(mode==='low'){const d=hyp(tx-Q.x,ty-Q.y)||1;tx-=(tx-Q.x)/d*.7;ty-=(ty-Q.y)/d*.7}   // low and a step short: away from the defender's hands
  const mr=maxRange(),d=hyp(tx-Q.x,ty-Q.y);if(d>mr){tx=Q.x+(tx-Q.x)*mr/d;ty=Q.y+(ty-Q.y)*mr/d}
  PAD.thr=null;aim=null;throwBall(Math.min(tx,119.5),clamp(ty,.8,FW-.8),bullet,r,lob);
  if(mode==='low'&&ball&&ball.state==='air'){ball.h*=.55;ball.low=true}
  padLog('throw:'+mode+':'+r.key);
}
function padScramble(){if(!padQB())return;play.scramble=true;play.scrT=play.t;if(!S.conv){tstat().rushAtt++;ps(Q).ra++}$('#bulletBtn').hidden=true;aim=null;PAD.thr=null;hideActs();showActs();padLog('scramble')}
function padQBLive(I){
  const {dn,b,rx,ry,rm,now}=I,men=padMen(false);
  if(dn(PB.RT))return padScramble();
  if(dn(PB.R3)&&typeof throwAway==='function'){padLog('throwaway');PAD.thr=null;return throwAway()}
  for(const [p,k] of men){const i=PB[k];if(!dn(i))continue;
    const mode=b[PB.LB]?'lob':b[PB.LT]?'low':padSet('padPass','hold')==='bullet'?'bullet':null;
    if(mode)return padThrow(p,mode);PAD.thr={p,i,t:now};return}
  const t=PAD.thr;
  if(t){if(!men.some(([p])=>p===t.p))PAD.thr=null;else if(!b[t.i])return padThrow(t.p,'touch');else if(now-t.t>=PAD_HOLD)return padThrow(t.p,'bullet')}
  if(rm>.7&&!PAD.flick){PAD.flick=true;const ang=Math.atan2(ry,rx);let best=null,bs=1e9;
    for(const [r] of men){const a=Math.atan2((r.y-Q.y)*VY,r.x-Q.x);let d=Math.abs(a-ang);if(d>Math.PI)d=2*Math.PI-d;if(d<bs){bs=d;best=r}}
    if(best&&bs<1.1)padThrow(best,'touch')}
  if(rm<.3)PAD.flick=false;
}
/* a forced stiff arm (05c doTruck picks truck or stiff arm by the angle; R1 always stiff-arms) */
function padStiff(){const pl=play,c=pl&&pl.carrier;if(!c||pl.dive>0||pl.hurdle>0)return;if(pl.jukeCD>0){if(pl.jukeCD<.25)pl.buf={k:'truck',t:.25};return}
  moveFeel(c);pl.moveId++;c.stiff=.5;pl.stiffT=.5;pl.jukeCD=.8;pl.move='stiff';setAnim(c,'stiff')}
function padSlide(){const pl=play,c=pl&&pl.carrier;if(!c||pl.dive>0||pl.hurdle>0)return;doDive();if(pl.dive>0){pl.qbSlide=true;setAnim(c,'slide',.6);try{fx('slide',{p:c})}catch(e){}}}
/* right stick: ↔ juke (the runner's left is the top of the screen), ↑ truck, a half turn spins */
function padRS(I){
  const {rx,ry,rm,now}=I;let g=PAD.rs;
  if(rm>.6){const a=Math.atan2(ry,rx);
    if(!g)g=PAD.rs={a0:a,a,rot:0,t0:now,fired:false};
    else{let d=a-g.a;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;g.rot+=d;g.a=a;
      if(!g.fired&&Math.abs(g.rot)>=2.4){g.fired=true;padLog('spin');doSpin()}}
    if(!g.fired&&now-g.t0>200&&Math.abs(g.rot)<.7){g.fired=true;padRSDir(g.a0)}}
  else if(rm<.3&&g){if(!g.fired&&Math.abs(g.rot)<1.6)padRSDir(g.a0);PAD.rs=null}
}
function padRSDir(a){const x=Math.cos(a),y=Math.sin(a);
  if(-y>Math.abs(x)*.9){padLog('truck');doTruck()}
  else if(Math.abs(x)>=Math.abs(y)*.9){padLog('juke');doJuke(x<0?-1:1)}}
function padRunLive(I){
  const {dn,b}=I,c=play.carrier;
  if(dn(PB.B)){padLog('spin');doSpin()}
  if(dn(PB.Y)){padLog('hurdle');doHurdle()}
  if(dn(PB.X)){if(c===Q){padLog('slide');padSlide()}else{padLog('dive');doDive()}}
  if(dn(PB.RB)){padLog('stiff');padStiff()}
  if(dn(PB.A)&&typeof arcBurst==='function'){padLog('burst');arcBurst()}
  if(dn(PB.LT)&&play.pitchMan&&!play.pitched&&typeof doPitch==='function'){padLog('pitch');doPitch();showActs()}
  if(c){const cv=!!b[PB.LB];if(cv&&!c.cover)padLog('cover');c.cover=cv}
  padRS(I);
}
/* △: play the ball (go for the pick); far from it, break on the landing spot for a beat */
function padPlayBall(){const d=S.ctrl;if(!d||!play)return;
  if(ball.state==='air'&&!ball.pitch){play.uMode='int';if(hyp(ball.tx-d.x,ball.ty-d.y)<3.2){play.swat=.6;d.z=.5;toast('Going for the pick!')}else PAD.ballT=.7}
  else userTackle()}
function padDefLive(I){
  const {dn,rx,ry,rm}=I,d=S.ctrl;
  if(dn(PB.B)){padLog('switch');return arcSwitch()}
  if(dn(PB.A)){padLog('tackle');return userTackle()}
  if(dn(PB.X)){const c=play.carrier;
    if(ball.state==='air'&&!ball.pitch&&d&&hyp(ball.tx-d.x,ball.ty-d.y)<4){play.uMode='swat';padLog('swat');return userTackle()}
    padLog('dive');if(d&&c&&c.side!==d.side){const dx=c.x-d.x,dy=c.y-d.y,n=hyp(dx,dy)||1;return arcDive(dx/n,dy/n)}return userTackle()}
  if(dn(PB.Y)){padLog('ball');return padPlayBall()}
  if(dn(PB.RB)){padLog('strip');if(d)d.strip=.8;return userTackle()}
  if(rm>.7&&!PAD.flick){PAD.flick=true;if(-ry>Math.abs(rx)*.8&&d){padLog('hitstick');d.hitStick=.7;userTackle()}}
  if(rm<.3)PAD.flick=false;
}
/* R2 sprint: the runner or your defender, faster while it is held; it burns stamina and the boost fades as he tires */
const padSprK=p=>1+.065*(1-clamp((((p&&p.fat)||0)-.1)/.55,0,1));
function padSprint(I,dt){
  let p=null;if(I&&S.phase==='live'&&play&&I.b[PB.RT]&&!padQB()){if(meOff()){if(isRunner()&&play.carrier&&play.carrier.side==='o'&&userCtl(play.carrier))p=play.carrier}else if(S.ctrl&&!play.st)p=S.ctrl}
  if(p&&p!==PAD.sprP)padLog('sprint');PAD.sprP=p;PAD.spr=!!p;if(p)p.fat=(p.fat||0)+dt*.02;
}
{const mm=moveMul;moveMul=function(){const v=mm.apply(this,arguments),c=play&&play.carrier;if(!c)return v;return PAD.spr&&c===PAD.sprP?v*padSprK(c):c.cover?v*.97:v}}
{const st=steer;steer=function(p,tx,ty,spd,dt,acc){if(PAD.spr&&p===PAD.sprP&&p.side==='d')spd*=padSprK(p);return st.call(this,p,tx,ty,spd,dt,acc)}}
/* 05d resolveCatch: △ (go for the pick) leans the user's play on the ball toward an interception, □ toward the knock-down */
const padUM=pl=>pl&&pl.uMode==='int'?.08:pl&&pl.uMode==='swat'?-.06:0;
function padLive(I){
  const {lx,ly,lm}=I;
  if(S.phase==='live'&&play&&!touch){
    if(PAD.ballT>0&&S.ctrl&&ball.state==='air'&&lm<.3){const d=S.ctrl,dx=ball.tx-d.x,dy=ball.ty-d.y,n=hyp(dx,dy)||1;stick={dx:dx/n,dy:dy/n,m:70,pad:true}}
    else if(lm>.02){const wy=ly/VY,n=hyp(lx,wy)||1;stick={dx:lx/n,dy:wy/n,m:14+56*lm,pad:true}}else if(stick&&stick.pad)stick=null}
  else if(stick&&stick.pad&&S.phase!=='live')stick=null;
  if(S.phase!=='live'||!play)return;
  if(padQB())return padQBLive(I);
  PAD.thr=null;if(PAD.rs&&!isRunner())PAD.rs=null;
  if(!meOff()||(play.st&&!isRunner()))return padDefLive(I);
  if(isRunner()&&play.carrier&&userCtl(play.carrier))return padRunLive(I);
}

/* ---------- the receiver icons (QB after the snap, and while picking a man at the line); 08c drawStick → 2D and the 3D overlay ---------- */
function padDraw(c){
  if(!PAD.act)return;const pre=S.phase==='presnap'&&(!!PAD.pick||!meOff()&&!!S.dpick),qb=padQB();if(!pre&&!qb)return;
  const s=scE(),r=clamp(s*.62,12,17),hi=PAD.thr&&PAD.thr.p;
  for(const [o,k] of padMen(pre)){let [bx,by]=typeof arcBadge==='function'?arcBadge(o):[X(o.x),Y(o.y)-s*2.8];const off=bx>W-r-4||bx<r+4;bx=clamp(bx,r+4,W-r-4);by=clamp(by,r+4,H-r-4);
    const [,nd]=nearest(DEF,o.x,o.y,d=>d.stun<=0),ring=pre?'rgba(255,210,63,.95)':typeof openCol==='function'?openCol(nd):'#fff';
    pgDraw(c,k,bx,by,r,ring,hi===o);
    if(off){c.save();c.fillStyle=ring;c.beginPath();const ax=bx>W/2?bx+r+2:bx-r-2,dir=bx>W/2?1:-1;c.moveTo(ax+dir*7,by);c.lineTo(ax,by-6);c.lineTo(ax,by+6);c.closePath();c.fill();c.restore()}}
}

/* ---------- glyph hints on key buttons and the legend over the snap bar ---------- */
const PAD_HINTS=[['#snapGo','A'],['#snapBack','LT'],['#snapAdj','UP'],['#snapKill','RT'],['#toBtn','TP'],['#dsnapBack','X'],['#dsnapAdj','Y'],['#hotBar [data-x]','B'],
  ['#dadjMenu .dadj-done','B'],['#resume','B'],['#kickBtn','A'],['#pcxX','B'],['#replayBtn','Y'],['#callRow [data-coach]','Y'],['#postGo','A'],['#dcGo','A']];
function padHints(){
  const g=padGS(),put=(e,k,cls,where)=>{let h=e.querySelector(`:scope > .${cls}`);if(h&&h.dataset.k===k+g)return;if(h)h.remove();e.insertAdjacentHTML(where||'afterbegin',`<i class="${cls}" data-k="${k+g}" aria-hidden="true">${pgHTML(k)}</i>`)};
  for(const [s,k] of PAD_HINTS)for(const e of document.querySelectorAll(s))put(e,k,'gph');
  for(const e of document.querySelectorAll('#callRow .cs-tabs:not(.cs-fronts):not(.dcs-row),#callRow .dcs-row[aria-label="Pressure"]')){put(e,'LB','gph-l');put(e,'RB','gph-r','beforeend')}
}
const LEG={off:[['X','Audible'],['Y','Hot route'],['B','Motion'],['RB','Protection'],['LB','Hard count']],
  pick:[['A,B,X,Y,RB','Receiver’s button'],['LT','Back']],aud:[['A,B,X,Y','Pick an audible'],['LT','Back']],
  def:[['B','Switch'],['X','Calls'],['Y','Adjust'],['RB','Line'],['LB','LBs']],
  qb:[['A,B,X,Y,RB','Throw · hold for a bullet'],['LB','+ button · lob'],['LT','+ button · low'],['RT','Scramble'],['R3','Throw away']],
  run:[['RT','Sprint'],['RS','Juke · truck'],['B','Spin'],['Y','Hurdle'],['X','Dive'],['RB','Stiff arm'],['LB','Protect']],
  dl:[['B','Switch'],['A','Tackle'],['X','Dive'],['Y','Play ball'],['RB','Strip'],['RT','Sprint']]};
function padLegKey(){
  if(!PAD.act||padVis($('#pausem'))||!S.home||S.ff||S.phase==='hub'||S.auto&&!(typeof autoSprite==='function'&&autoSprite()))return '';
  const open=['#adjMenu','#hotBar','#dadjMenu','#call','#modal','#pausem','#opt','#kick','#celebSheet'].some(s=>padVis($(s)));
  if(PAD.aud)return 'aud';if(PAD.pick)return 'pick';if(open)return '';
  if(S.phase==='presnap')return meOff()?(padVis($('#snapBar'))?'off':''):'def';
  if(S.phase==='live'&&play&&!play.st){if(padQB())return 'qb';if(meOff()&&isRunner()&&play.carrier&&userCtl(play.carrier))return 'run';if(!meOff()&&S.ctrl)return 'dl'}
  return '';
}
function padLeg(k){
  let el=$('#padLeg');if(!el){el=document.createElement('div');el.id='padLeg';el.setAttribute('aria-hidden','true');el.hidden=true;($('#app')||document.body).appendChild(el)}
  const sig=k?k+padGS():'';if(sig!==PAD.legK){PAD.legK=sig;
    if(k&&LEG[k])el.innerHTML=LEG[k].map(([ks,l])=>`<span class="pl">${ks.split(',').map(pgHTML).join('')}<b>${l}</b></span>`).join('');el.hidden=!k;el.classList.toggle('live',k==='qb'||k==='run'||k==='dl')}
  document.documentElement.classList.toggle('pad-leg',!!k);
  if(k){const bar=[$('#snapBar'),$('#dsnapBar')].find(padVis),ph=(el.offsetParent||document.body).getBoundingClientRect();el.style.bottom=bar?Math.round(ph.bottom-bar.getBoundingClientRect().top+6)+'px':'';
    document.documentElement.style.setProperty('--legH',(el.offsetHeight+8)+'px')}   // the hint line steps up by the legend's own height
}
/* the shell's controller extras: rumble on / off, the light bar in your colours, R2 resistance (off: -1) */
function padPost(o){try{const h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.pad;if(h)h.postMessage(o)}catch(e){}if(window.__PADLOG__)window.__PADLOG__.push(JSON.stringify(o))}
function padNative(force){
  const t=S.home&&S.phase!=='hub'&&S.phase!=='boot'?S.home:LG&&typeof T==='function'&&LG.user!=null?T(LG.user):null,col=t&&/^#[0-9a-f]{6}$/i.test(t.c1||'')?t.c1:'';
  const sig=[padSet('padRumble',true)!==false,col].join('|');if(!force&&sig===PAD.nsig)return;PAD.nsig=sig;
  const o={rumble:padSet('padRumble',true)!==false};if(col)o.light=col;padPost(o);
}
function padTrigTick(now){
  let v=-1;const p=PAD.sprP||(S.phase==='live'&&play&&!play.st?(meOff()?(isRunner()&&play.carrier&&userCtl(play.carrier)?play.carrier:null):S.ctrl):null);
  if(p&&padSet('padTrig',true)!==false)v=Math.round(clamp(.12+(p.fat||0)*1.2,.12,1)*20)/20;
  if(v!==PAD.trig&&now>PAD.trigT){PAD.trig=v;PAD.trigT=now+200;padPost({trig:v})}
}
function padTick(I){
  const now=I.now,dt=Math.min(.05,(now-(PAD.lt||now))/1000);PAD.lt=now;
  padSprint(I,dt);
  const d=S.ctrl;if(d){if(d.strip>0)d.strip-=dt;if(d.hitStick>0)d.hitStick-=dt}if(PAD.ballT>0)PAD.ballT-=dt;
  if(PAD.aud&&$('#adjMenu').hidden)padAudEnd();if(PAD.pick&&S.phase!=='presnap')PAD.pick=null;
  if(now>PAD.tickT){PAD.tickT=now+250;padHints();padNative(false)}
  padLeg(padLegKey());padTrigTick(now);
}

/* ---------- the per-frame poll ---------- */
function padPoll(){
  const st=padState(),now=performance.now();
  if(!st){if(PAD.on){PAD.on=false;padUse(false);PAD.thr=null;PAD.spr=false;PAD.sprP=null;padPost({trig:-1})}return}
  if(!PAD.on){PAD.on=true;PAD.prev=st.b.slice();PAD.hT=[];PAD.kind=padKindOf(st.id,st.k);try{toast('Controller connected')}catch(e){}PAD.nsig='';padLog('connect:'+PAD.kind)}
  PAD.kind=padKindOf(st.id,st.k);
  const b=st.b,pr=PAD.prev;PAD.prev=b.slice();const dn=i=>!!b[i]&&!pr[i];
  for(let i=0;i<b.length;i++)if(dn(i))PAD.hT[i]=now;
  const [lx,ly,lm]=padDZ(st.a[0],st.a[1]),[rx,ry,rm]=padDZ(st.a[2],st.a[3]);
  if(b.some(v=>v)||lm>.25||rm>.25){PAD.used=now;padUse(true)}
  if(!PAD.act)return;
  const I={b,dn,lx,ly,lm,rx,ry,rm,now};
  padTick(I);
  if(dn(PB.START)){padLog('start');if(S.paused&&padVis($('#pausem')))$('#resume').click();else if(padVis($('#pauseBtn')))$('#pauseBtn').click();return}
  if((dn(PB.TP)||dn(PB.SEL))&&S.phase==='presnap'&&padVis($('#toBtn'))&&!padVis($('#call'))){padLog('timeout');$('#toBtn').click();return}
  if(S.phase==='kick'&&padVis($('#kick'))){if(dn(PB.A)&&!$('#kickBtn').disabled){padLog('kick');kickTap()}return}
  const L=S.phase==='live'&&!S.paused?(padVis($('#modal'))?$('#modal'):null):padLayer();
  if(L){if(L.id==='snapBar')return padLineOff(I,L);if(L.id==='dsnapBar')return padLineDef(I,L);return padMenu(I,L)}
  if(PAD.layer){PAD.layer=null;padFocus(null)}
  if(S.paused)return;
  if(S.phase==='replay'&&(dn(PB.A)||dn(PB.B))){if(typeof endReplay==='function')endReplay();return}
  if(S.phase==='dead'&&play){if(dn(PB.Y)&&padVis($('#replayBtn'))){startReplay();return}if(dn(PB.A)&&deadT>.2&&now-(S.deadAt||0)>350){deadT=.12;return}}
  if(S.phase==='presnap'&&!meOff())return padLineDef(I,null);
  if(S.phase==='presnap'&&meOff()&&S.pc)return padLineOff(I,null);
  padLive(I);
}
