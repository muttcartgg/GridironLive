/* =========================================================
   04 · Hub UI: save slots, team picker, dynasty hub, offseason
   ========================================================= */
let TAB='home',SETUP=null,ROSTER_FILTER='All';
/* the new season's development report (04i) opens once, on Home: switch tabs before it comes up and it waits for the next Home visit */
let DEV_PEND=null;
function devRepHome(){if(DEV_PEND==null)return;if(!LG||DEV_PEND!==LG.season||!LG.devRep||LG.devRep.s!==LG.season){DEV_PEND=null;return}
  if(TAB==='home'&&$('#modal').hidden&&!$('#hub').hidden&&typeof openDevReport==='function'){DEV_PEND=null;openDevReport()}}
/* team badge: the generated shield, or the imported logo on a light shield once it loads (02c-packs.js) */
const badge=(t,cls='')=>{if(t.bdg&&typeof bdgURL==='function')return `<span class="badge bd ${cls}"><img src="${bdgURL(t)}" alt="${esc(t.abbr)}" decoding="async"></span>`;const u=typeof teamLogoURL==='function'?teamLogoURL(t,true):'';return `<span class="badge ${cls}${u?' hl':''}" style="--c1:${t.c1};--c2:${t.c2};--bt:${inkOn(t.c1)}">${u?`<img src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onload="this.parentNode.classList.add('ok')" onerror="this.remove()"><span class="ab">${esc(t.abbr)}</span>`:esc(t.abbr)}</span>`};
const recStr=t=>`${t.rec.w}–${t.rec.l}`;
const tcell=(t,label)=>`<div class="tname" data-team="${t.id}" style="cursor:pointer">${badge(t,'sm')}<span>${esc(label||rankTag(t.id)+t.city)}</span></div>`;
function applyTeamTheme(t){UI.apply(t)}   /* 01c: the school's palette (Team colors) or its raw colours (Broadcast) */
/* art style: 3D broadcast (08t: the Modern broadcast UI theme over a WebGL scene) is the only one. Every dynasty moves to
   it once (settings.v3d; older saves may say 'retro', the removed Pixel style). If WebGL 2 is missing or 3D can't start,
   the Modern 2D view (drawModern, 08) stands in for the rest of the session (settings.style 'modern'), with one toast;
   the next launch tries 3D again. QA pages (tools/qa/_boot.js sets window.__QA2D__) use the 2D view on purpose, since
   headless WebGL is software-rendered and slow. The title screen and menus use the same theme (render '3d'). */
let G2D=null;   // why the 2D view is on: 'qa' | 'nogl' (null: 3D)
function use3D(){if(G2D)return false;if(window.__QA2D__){G2D='qa';return false}
  if(typeof g3Init==='function'&&g3Init())return true;
  G2D='nogl';if(typeof toast==='function')toast('3D needs WebGL 2 · using the 2D view');return false}
function applyStyle(){const s=LG&&LG.settings;if(s&&!s.v3d){s.v3d=1;delete s.pix1}
  const on=s?use3D():!G2D&&!window.__QA2D__;if(s)s.style=on?'3d':'modern';
  const d=document.documentElement.dataset;d.style='modern';d.render=on?'3d':'2d';if(typeof g3Show==='function')g3Show(on&&!!s);
  if(typeof resize==='function'&&W)resize()}
let saveTimer=null;
function saveNow(now){if(!LG||!SLOT)return;clearTimeout(saveTimer);saveTimer=null;if(now){Saves.save(SLOT,LG);return}saveTimer=setTimeout(()=>{saveTimer=null;Saves.save(SLOT,LG)},700)}
function flushSave(){if(saveTimer){clearTimeout(saveTimer);saveTimer=null;Saves.save(SLOT,LG)}}
function hideAll(){['#hub','#setup','#post','#modal','#card','#pausem','#call','#opt','#kick','#sb','#pauseBtn','#toBtn','#bulletBtn','#snapBar','#actBar','#celebBtn','#celebSheet','#replayBtn','#replayBar','#hotBar','#photoBar','#wm','#pauseInfo','#ticker','#wpG','#dbm','#studio'].forEach(s=>$(s).hidden=true);$('#lower').classList.remove('on');document.documentElement.classList.remove('ticker');hint('')}
function openModal(html,wide){$('#modalBody').className='panel'+(wide?' wide':'');$('#modalBody').innerHTML=html;$('#modal').hidden=false;$('#modal').scrollTop=0}
const closeModal=()=>{$('#modal').hidden=true};
const on=(id,f)=>{const e=document.getElementById(id);if(e)e.onclick=f};
/* pregame odds for team a (homeEdge: 1 home, 0 neutral, -1 road) from the point-spread model in 05w-winprob.js */
const winProb=(a,b,homeEdge)=>winProbPre(a,b,homeEdge||0);

/* ---------- shared menu helpers (title, team select, hub, pregame) ---------- */
const deepC=t=>lum(t.c1)>.6&&lum(t.c2)<lum(t.c1)?t.c2:t.c1;   /* the darker team color, for gradients behind white text */
const starsHTML=n=>{n=clamp(Math.round(n||0),0,5);return `<span class="stars" role="img" aria-label="Prestige ${n} of 5">${'★'.repeat(n)}<i>${'★'.repeat(5-n)}</i></span>`};
const fitOf=t=>{const o=tOvr99(teamOvr(t)),p=t.prestige;return o>=92||p>=5?['gold','Contender']:o>=86||p>=4?['blue','Top 25']:o<70||p<=1?['hot','Rebuild']:p<=2&&o>=78?['ok','Sleeper']:['','Build-up']};
const cfpOf=id=>{const i=(LG.cfpRank||[]).indexOf(id);return i>=0&&i<25?i+1:null};
const ordinal=n=>n+(['st','nd','rd'][((n+90)%100-10)%10-1]||'th');
const KICK={Noon:'12:00 PM',Afternoon:'3:30 PM',Primetime:'7:30 PM'};
/* forecast high for a game (same curve the broadcast uses on game day, without the random part) */
const fcTemp=(g,wk)=>{if(g&&g.tf!=null)return g.tf;const b=84-(wk||0)*3.2-(g.slot==='Primetime'?7:g.slot==='Noon'?-3:0);return Math.round(g.wx==='Snow'?27:g.wx==='Rain'?Math.max(38,b-6):Math.max(30,b))};
const lineStr=(a,b,s)=>{const v=Math.round(Math.abs(s)*2)/2;return v<.5?'Pick ’em':`${(s>0?a:b).abbr} −${v}`};
const ICO={play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  code:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
/* the slot meta keeps the imported logo (if any) so the title screen can show it without opening the save */
if(!Saves._lg){const t0=Saves.touch;Saves._lg=1;Saves.touch=function(slot,L){t0.call(this,slot,L);try{const u=L.teams[L.user],lg=typeof teamLogoURL==='function'?teamLogoURL(u,true):'';if(lg){const m=this.meta();if(m.slots[slot]){m.slots[slot].logo=lg;this.writeMeta(m)}}}catch(e){}}}

/* title screen backdrop: two light towers, sweeping beams and drifting haze on a tiny canvas the CSS scales up (soft for free).
   ~30 fps, stops as soon as the title screen is hidden; one still frame with reduced motion. */
const Stage={raf:0,
  run(){const cv=$('#stageCv'),sc=$('#setup');if(!cv||this.raf)return;const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;let last=-99;
    const loop=t=>{this.raf=0;if(sc.hidden||!sc.classList.contains('title'))return;if(t-last>=32){last=t;this.draw(cv,t/1000)}if(!rm)this.raf=requestAnimationFrame(loop)};
    this.raf=requestAnimationFrame(loop)},
  draw(cv,t){
    const W=220,H=clamp(Math.round(W*innerHeight/Math.max(1,innerWidth)),45,520);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
    const x=cv.getContext('2d');x.clearRect(0,0,W,H);x.globalCompositeOperation='lighter';
    const port=H>W,ty=H*(port?.075:.13),len=Math.hypot(W,H)*1.15;
    for(const [tx,s] of [[W*.1,1],[W*.9,-1]]){
      for(let i=0;i<3;i++){
        const a=Math.PI/2-s*((port?.28:.62)+i*(port?.17:.24))+Math.sin(t*.32+i*1.9+s*.7)*.045,sp=.075+i*.012,fl=.85+.15*Math.sin(t*1.7+i*2.3+s);
        const g=x.createLinearGradient(tx,ty,tx+Math.cos(a)*len*.8,ty+Math.sin(a)*len*.8);
        g.addColorStop(0,`rgba(255,246,222,${.2*fl})`);g.addColorStop(.45,`rgba(205,220,255,${.07*fl})`);g.addColorStop(1,'rgba(205,220,255,0)');
        x.fillStyle=g;x.beginPath();x.moveTo(tx,ty);x.lineTo(tx+Math.cos(a-sp)*len,ty+Math.sin(a-sp)*len);x.lineTo(tx+Math.cos(a+sp)*len,ty+Math.sin(a+sp)*len);x.closePath();x.fill();
      }
      const gl=x.createRadialGradient(tx,ty,0,tx,ty,W*.16);gl.addColorStop(0,'rgba(255,250,235,.9)');gl.addColorStop(.18,'rgba(255,240,205,.32)');gl.addColorStop(1,'rgba(255,240,205,0)');
      x.fillStyle=gl;x.fillRect(tx-W*.16,ty-W*.16,W*.32,W*.32);
      x.fillStyle='rgba(255,255,250,.95)';for(let r=0;r<2;r++)for(let c=0;c<4;c++)x.fillRect(tx-6+c*3.4,ty-3+r*3.2,2,2);
    }
    for(const [cx,cy,r,c] of [[.32+.12*Math.sin(t*.07),.5,.75,'rgba(90,130,210,.07)'],[.7+.1*Math.cos(t*.05),.68,.6,'rgba(120,150,220,.06)'],[.5,.98,.7,'rgba(70,170,110,.08)']]){
      const h=x.createRadialGradient(cx*W,cy*H,0,cx*W,cy*H,r*Math.max(W,H*.6));h.addColorStop(0,c);h.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=h;x.fillRect(0,0,W,H)}
    x.globalCompositeOperation='source-over';
  }};
addEventListener('resize',()=>{const sc=$('#setup');if(sc&&!sc.hidden&&sc.classList.contains('title'))Stage.run()});

const WHATS_NEW=[
  ['Team colors','Every menu now wears your school’s colors, tuned so text stays easy to read. Prefer the TV look? Settings › Look › Menu style.'],
  ['Twelve dynasty slots','Run up to twelve dynasties. Sort them by last played or by slot; tap one to rename, duplicate, back up or delete it.'],
  ['Real player photos','Imported players show their real headshot on the roster, player card, broadcast graphics and award cards (online; Settings › Rosters & data).'],
  ['112-play playbook','12 formations with real RPO and option reads: the QB gives, keeps, pulls or throws off the read defender.'],
  ['New play calling','Category tabs, formation chips, route art, three Coach’s picks, and a snap bar with audibles, motion, hard counts and hot routes.'],
  ['Smarter defense and CPU','6 fronts × 13 coverages and blitzes; the CPU calls by situation, runs a two-minute drill and goes for it by the numbers.'],
  ['2026 rules','Penalties called during plays, targeting with replay review, the college clock and current NCAA overtime.'],
  ['Live turnovers','Loose balls bounce, players dive for them, and pick-sixes and scoop-and-scores happen naturally.'],
  ['Special teams you play','Kickoffs, squibs and onside kicks, punts with gunners and muffs, blocked kicks and the fair catch kick.'],
  ['Passing and coverage','Accuracy, arm strength, tipped balls, contested catches, press jams and pattern-matching zones.'],
  ['TV broadcast package','A new score bug, big-moment graphics, win probability with swing callouts, and rebuilt pregame and halftime shows.'],
  ['Rankings that feel real','An AP poll that moves like voters, CFP committee rankings from Week 10 and the 12-team playoff.'],
  ['Gameday look','New stadium, crowds, player models, animations, field markings, lighting by kickoff time and a 7-person officiating crew.'],
  ['Real rosters (optional)','Import 2026 rosters and logos for every FBS and FCS program from a file.']];

function openWhatsNew(){openModal(`<div class="eyebrow">Gridiron Live 7</div><div class="h2">What’s new</div><ul class="wn">${WHATS_NEW.map(([h,d])=>`<li><b>${h}</b><span>${d}</span></li>`).join('')}</ul><button class="btn light wide" id="wnX">Done</button>`);on('wnX',closeModal)}
/* a skeleton of the hub while a save loads (or the real season replays), so the tap always lands somewhere */
function showLoading(label){hideAll();const s=$('#setup');s.classList.remove('title');
  $('#setupBody').innerHTML=`<div class="skel" role="status" aria-live="polite"><div class="sk-top"><i class="sk sk-b"></i><span><i class="sk sk-l"></i><i class="sk sk-s"></i></span></div><i class="sk sk-card"></i><span class="grid2"><i class="sk sk-card sm"></i><i class="sk sk-card sm"></i></span><p class="note">${esc(label||'Loading…')}</p></div>`;s.hidden=false}

/* ---------- title screen + slot manager (12 slots) ----------
   One compact row per dynasty: slot number, team mark, school, record, season and week, last played, Continue. Rows sort
   by last played or by slot number (meta.sort). Tapping a row opens its tools: rename, duplicate into an empty slot, back
   up to a file (10b), restore the automatic backup, delete (with a confirmation). Empty slots are one strip of tiles. */
let SLOT_OPEN=null;
/* week labels in a slot row: short enough for one line at 390 pt */
const slotWk=l=>{l=String(l||'');const m=/^Week (\d+)$/.exec(l);return m?'Wk '+m[1]:{'Rivalry Week':'Rivalry','Championship Week':'Conf. title','Bowls & Playoffs':'Bowls','Playoff Quarterfinals':'CFP QF','Playoff Semifinals':'CFP semis','National Championships':'Title game','Season complete':'Final'}[l]||l};
function showSlots(keep){
  const y=keep===true&&$('#setup .scroll')?$('#setup .scroll').scrollTop:0;
  hideAll();S.phase='menu';LG=null;SLOT=null;applyStyle();UI.apply(null);if(typeof g3Show==='function')g3Show(false);if(typeof ath3dReset==='function')try{ath3dReset()}catch(e){}
  const m=Saves.meta(),used=SLOTS.filter(n=>m.slots[n]),free=SLOTS.filter(n=>!m.slots[n]),sort=m.sort==='slot'?'slot':'recent';$('#setup').classList.add('title');
  if(SLOT_OPEN&&!m.slots[SLOT_OPEN])SLOT_OPEN=null;
  const order=used.slice().sort(sort==='slot'?(a,b)=>a-b:(a,b)=>(m.slots[b].updated||0)-(m.slots[a].updated||0)||a-b);
  const row=n=>{const s=m.slots[n],t={abbr:s.abbr,c1:s.c1,c2:s.c2,logo:s.logo},wk=/^Week (\d+)$/.exec(s.label||''),bak=KV.lazy.has('gl3.bak'+n)||!!KV.get('gl3.bakt'+n),open=SLOT_OPEN===n,d=deepC(t);   // bakt: the small timestamp key, not the whole backup
    return `<div class="sm-row${open?' open':''}" id="slotRow-${n}" style="--c1:${s.c1};--c2:${s.c2};--d:${d};--di:${inkOn(d)}">
      <button class="sm-tap" id="slotMore-${n}" aria-expanded="${open}" aria-controls="slotActs-${n}" aria-label="Slot ${n}, ${esc(s.team)}, ${esc(s.rec)}, ${s.season} ${esc(s.label||'')}. Show options">
        <span class="sm-n" aria-hidden="true">${n}<svg class="sm-chev" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></span>${badge(t,'smb')}
        <span class="sm-id"><b><span class="sm-cy">${esc(s.city||s.team)}</span>${s.city&&s.nick?`<span class="sm-nk">${esc(s.nick)}</span>`:''}</b><small>${s.live?'<i class="sm-live">Live</i>':''}<span class="sm-rec">${esc(s.rec)}</span><span>${s.season}</span><span>${esc(slotWk(s.label))}</span><span class="sm-t">${timeShort(s.updated)}</span></small></span></button>
      <button class="btn sm-go" id="slotGo-${n}" aria-label="${s.live?'Resume':'Continue'} ${esc(s.team)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg><span class="sm-gl">${s.live?'Resume':'Continue'}</span></button>
      <div class="sm-acts" id="slotActs-${n}"${open?'':' hidden'}>
        <p class="sm-who">${esc(s.coach)} · <b>${esc(s.name)}</b>${s.titles?` <span class="tag gold">${s.titles}× champion</span>`:''}</p>
        <div class="btns sm-tools" id="slotTools-${n}"><button class="btn ghost sm" id="slotRen-${n}">Rename</button><button class="btn ghost sm" id="slotDup-${n}"${free.length?'':' disabled'}>Duplicate</button><button class="btn ghost sm" id="slotExp-${n}">Back up</button>${bak?`<button class="btn ghost sm" id="slotBak-${n}">Restore backup · ${timeAgo(+KV.get('gl3.bakt'+n))}</button>`:''}<button class="btn ghost sm sm-del" id="slotDel-${n}">Delete</button></div>
        <div class="sm-form" id="slotRenF-${n}" hidden><div class="field-row"><label for="slotRenI-${n}">Dynasty name</label><input type="text" id="slotRenI-${n}" maxlength="28" value="${esc(s.name)}"></div><div class="btns"><button class="btn sm" id="slotRenGo-${n}">Save name</button><button class="btn ghost sm" id="slotRenX-${n}">Cancel</button></div></div>
        <div class="sm-form" id="slotDupF-${n}" hidden><span class="eyebrow">Copy into an empty slot</span><div class="seg slotpick" id="slotDupS-${n}">${free.map((f,i)=>`<button data-v="${f}" aria-pressed="${i===0}" aria-label="Slot ${f}">${f}</button>`).join('')}</div><div class="btns"><button class="btn sm" id="slotDupGo-${n}">Duplicate</button><button class="btn ghost sm" id="slotDupX-${n}">Cancel</button></div></div>
        <div id="slotConf-${n}" class="sl-conf sm-form" hidden><p class="note sm-warn">Delete <b>${esc(s.name)}</b> for good? Its backup is deleted too.</p><div class="btns"><button class="btn danger sm" id="slotYes-${n}">Delete</button><button class="btn ghost sm" id="slotNo-${n}">Keep</button></div></div>
      </div></div>`};
  $('#setupBody').innerHTML=`
    <header class="ttl"><h1 class="ttl-word" aria-label="Gridiron Live"><span class="g">Gridiron</span><span class="l">Live</span></h1>
      <p class="ttl-sub">College football dynasty. 265 programs, 2026 season.</p>
      <button class="ttl-new" id="whatsNew">What’s new</button></header>
    <div class="sm-bar"><div class="eyebrow ttl-h">Dynasties <span class="ttl-cnt">${used.length} of ${SLOTS.length}<span class="sm-used"> slots used</span></span></div>
      ${used.length>1?`<div class="seg sm-sort" id="slotSort" role="group" aria-label="Sort dynasties">${[['recent','Recent','Sort by last played'],['slot','Slot','Sort by slot number']].map(([v,l,a])=>`<button data-v="${v}" aria-pressed="${sort===v}" aria-label="${a}">${l}</button>`).join('')}</div>`:''}</div>
    ${used.length?`<div class="sm-list" id="slotList">${order.map(row).join('')}</div>`:''}
    ${free.length?`<div class="sm-new"><div class="sm-nh"><span class="eyebrow">${used.length?'New dynasty':'Start a dynasty'}</span><span class="ttl-cnt">${free.length} empty</span></div><div class="sm-empty">${free.map(n=>`<button class="sm-add" id="slotNew-${n}" aria-label="New dynasty in slot ${n}"><span class="sm-plus" aria-hidden="true">+</span><span>Slot ${n}</span></button>`).join('')}</div></div>`:''}
    <div class="grid2 ttl-more">
      <div class="card ttl-act"><span class="ta-ic">${ICO.play}</span><div><div class="h2">Quick play</div><p class="note">One game between any two programs. Nothing is saved.</p></div><button class="btn ghost" id="quickPlay">Play</button></div>
      <div class="card ttl-act"><span class="ta-ic">${ICO.code}</span><div><div class="h2">Restore</div><p class="note">From a backup file or a save code.</p></div><span style="display:flex;flex-direction:column;gap:6px"><button class="btn ghost sm" id="restoreFile">File</button><button class="btn ghost sm" id="importCode">Code</button></span></div></div>`;
  on('restoreFile',()=>openRestoreFile(showSlots));
  on('quickPlay',()=>{ac();openQuickPlay()});
  on('whatsNew',openWhatsNew);
  document.querySelectorAll('#slotSort button').forEach(b=>b.onclick=()=>{const mm=Saves.meta();mm.sort=b.dataset.v==='slot'?'slot':'recent';Saves.writeMeta(mm);showSlots(true)});
  /* Continue opens at once: the last-played slot is unpacked in an idle moment on this screen (01 Saves.pre) */
  if(typeof hbIdle==='function'&&m.last&&m.slots[m.last])hbIdle(()=>{if(S.phase==='menu'&&!LG)Saves.pre(m.last)},900);
  const form=(n,id)=>{for(const f of ['slotRenF-','slotDupF-','slotConf-']){const e=document.getElementById(f+n);if(e)e.hidden=f+n!==id}const tl=document.getElementById('slotTools-'+n);if(tl)tl.hidden=!!id;if(id){const e=document.getElementById(id),i=e&&e.querySelector('input');if(i){i.focus();i.select()}}};
  for(const n of SLOTS){
    on('slotNew-'+n,async()=>{await KV.need(typeof PACK_KEY!=='undefined'?[PACK_KEY]:[]);if(S.phase==='menu'&&!LG)showSetup(n)});
    on('slotMore-'+n,()=>{const was=SLOT_OPEN===n;SLOT_OPEN=was?null:n;
      document.querySelectorAll('.sm-row').forEach(r=>{const k=+r.id.slice(8),o=k===SLOT_OPEN;r.classList.toggle('open',o);const a=document.getElementById('slotActs-'+k);if(a)a.hidden=!o;const t=document.getElementById('slotMore-'+k);if(t)t.setAttribute('aria-expanded',String(o));if(!o)form(k,null)})});
    on('slotRen-'+n,()=>form(n,'slotRenF-'+n));on('slotRenX-'+n,()=>form(n,null));
    on('slotRenGo-'+n,async()=>{const v=($('#slotRenI-'+n).value||'').trim();if(!v){toast('Type a name first');return}const ok=await Saves.rename(n,v);toast(ok?'Dynasty renamed':'That save could not be opened');showSlots(true)});
    on('slotDup-'+n,()=>form(n,'slotDupF-'+n));on('slotDupX-'+n,()=>form(n,null));
    document.querySelectorAll(`#slotDupS-${n} button`).forEach(b=>b.onclick=()=>document.querySelectorAll(`#slotDupS-${n} button`).forEach(x=>x.setAttribute('aria-pressed',String(x===b))));
    on('slotDupGo-'+n,async()=>{const b=document.querySelector(`#slotDupS-${n} [aria-pressed="true"]`),to=b?+b.dataset.v:0;if(!to)return;const ok=await Saves.dup(n,to);toast(ok?`Copied to slot ${to}`:'That copy could not be made');SLOT_OPEN=ok?to:n;showSlots(true)});
    on('slotExp-'+n,async()=>{const s=Saves.meta().slots[n];if(!s)return;try{const text=await backupText([n]);if(!text)throw new Error('empty');
      const how=saveTextFile(`GridironLive-${String(s.abbr).replace(/[^A-Za-z0-9]/g,'')||'dynasty'}-${s.season}-${ymd()}.json`,text);if(!how)throw new Error('save');toast(how==='native'?'Choose where to keep the backup':'Backup downloaded')}
      catch(e){console.error(e);toast('The backup could not be made')}});
    on('slotBak-'+n,()=>{openModal(`<div class="h2">Restore the backup?</div><p class="note">Slot ${n} goes back to the version saved ${timeAgo(+KV.get('gl3.bakt'+n))}. Anything after that is lost.</p><div class="btns"><button class="btn" id="bakYes">Restore</button><button class="btn ghost" id="bakNo">Cancel</button></div>`);on('bakNo',closeModal);on('bakYes',async()=>{closeModal();await KV.need(['gl3.bak'+n,'gl3.slot'+n]);toast(restoreBackup(n)?'Backup restored':'Backup could not be read');showSlots(true)})});
    /* saves the shell did not inject at launch arrive on demand: a brief loading state on the button */
    on('slotGo-'+n,async()=>{flushSave();const btn=document.getElementById('slotGo-'+n),wait=Saves.keys(n).some(k=>!KV.ready(k));if(wait&&btn){btn.disabled=true;btn.classList.add('busy');btn.querySelector('.sm-gl').textContent='Loading…'}
      const sk=wait?setTimeout(()=>{if(S.phase==='menu'&&!LG)showLoading('Opening your dynasty…')},250):0;
      const L=await Saves.loadAsync(n);clearTimeout(sk);if(btn){btn.disabled=false;btn.classList.remove('busy');btn.querySelector('.sm-gl').textContent=Saves.meta().slots[n]&&Saves.meta().slots[n].live?'Resume':'Continue'}if(LG||S.phase!=='menu')return;if(!L){toast('That save could not be opened');showSlots();return}SLOT_OPEN=null;LG=L;SLOT=n;bumpUID(LG);if(typeof packMetaOnLoad==='function')packMetaOnLoad(LG);muted=!!LG.settings.muted;applyStyle();showHub('home')});
    on('slotDel-'+n,()=>form(n,'slotConf-'+n));on('slotNo-'+n,()=>form(n,null));on('slotYes-'+n,()=>{Saves.del(n);SLOT_OPEN=null;toast(`Slot ${n} deleted`);showSlots(true)});
  }
  on('importCode',()=>{
    openModal(`<div class="eyebrow">Import save</div><div class="h2">Paste your save code</div><textarea id="codeIn" placeholder="GL3:…"></textarea>
      <div class="setrow"><span class="eyebrow">Into slot</span><div class="seg slotpick" id="codeSlot">${SLOTS.map(n=>`<button data-v="${n}" class="${m.slots[n]?'full':''}" aria-label="Slot ${n}${m.slots[n]?', in use':', empty'}">${n}</button>`).join('')}</div></div>
      <p class="note" id="codeTo"></p><p class="note" id="codeErr"></p><div class="btns"><button class="btn light" id="codeGo">Import</button><button class="btn ghost" id="codeX">Cancel</button></div>`);
    /* the first empty slot is picked; an occupied slot says which dynasty the import replaces */
    let slot=SLOTS.find(n=>!m.slots[n])||SLOTS[0];
    const pickSlot=v=>{slot=v;document.querySelectorAll('#codeSlot button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.v===v));const s=m.slots[v];
      $('#codeTo').innerHTML=s?`<b class="sm-warn">Replaces slot ${v}:</b> ${esc(s.team)} · ${esc(s.coach)} · ${esc(s.name)}`:`Slot ${v} is empty.`};
    document.querySelectorAll('#codeSlot button').forEach(b=>b.onclick=()=>pickSlot(+b.dataset.v));pickSlot(slot);
    on('codeX',closeModal);
    on('codeGo',async()=>{let L=null;try{L=Saves.importCode($('#codeIn').value);if(!L)throw 0}catch(e){$('#codeErr').textContent='That code could not be read. Make sure you copied all of it.';return}
      await KV.need(Saves.keys(slot));Saves.save(slot,L);closeModal();showSlots();toast('Save imported')});
  });
  $('#setup').hidden=false;$('#setup .scroll').scrollTop=y;Stage.run();
}

/* ---------- new dynasty: team picker ---------- */
function showSetup(slot){
  hideAll();S.phase='menu';$('#setup').classList.remove('title');UI.apply(null);
  SETUP={L:genNCAALeague(),slot,coach:'',name:'',diff:1,conf:'all',div:'FBS',sort:'prestige',q:'',league:'ncaa'};if(typeof packAutoApply==='function')packAutoApply(SETUP.L);
  renderSetup();$('#setup').hidden=false;$('#setup .scroll').scrollTop=0;
}
/* the schools that pass the division / conference / search filters, in the chosen order */
function setupTeams(){
  const st=SETUP,L=st.L,q=st.q.trim().toLowerCase();let teams=L.teams.slice();
  if(st.div!=='all')teams=teams.filter(t=>t.div===st.div);
  if(st.conf!=='all')teams=teams.filter(t=>t.conf===+st.conf);
  if(q)teams=teams.filter(t=>teamName(t).toLowerCase().includes(q)||t.abbr.toLowerCase().includes(q)||(t.stadium||'').toLowerCase().includes(q));
  return teams.sort(st.sort==='ovr'?(a,b)=>teamOvr(b)-teamOvr(a):st.sort==='name'?(a,b)=>a.city.localeCompare(b.city):(a,b)=>b.prestige-a.prestige||teamOvr(b)-teamOvr(a));
}
function renderTeamGrid(){
  const L=SETUP.L,teams=setupTeams(),g=$('#teamGrid');if(!g)return;
  g.innerHTML=teams.map(t=>{const [fc,fl]=fitOf(t);return `<button class="tp" id="tp-${t.id}" style="--c1:${t.c1};--c2:${t.c2}">${badge(t,'lg')}<span class="meta"><b>${esc(t.city)}</b><small>${esc(t.name)} · ${esc(confName(t.conf,L))}</small>${starsHTML(t.prestige)}<small class="st">${esc(t.stadium||'')}${t.cap?` · ${Math.round(t.cap/1000)}K`:''}</small></span><span class="rt"><span class="o">${tOvr99(teamOvr(t))}<small>OVR</small></span><span class="od"><i>OFF <b>${tOvr99(offOvr(t))}</b></i><i>DEF <b>${tOvr99(defOvr(t))}</b></i></span>${fl?`<span class="tag ${fc}">${fl}</span>`:''}</span></button>`}).join('')||'<p class="note">No schools match that search.</p>';
  $('#teamCount').textContent=`${teams.length} ${teams.length===1?'program':'programs'}`;
  g.querySelectorAll('.tp').forEach(b=>b.onclick=()=>openTeamDetail(+b.id.slice(3)));
}
function renderSetup(){
  const st=SETUP,L=st.L;invalidate();
  const confs=L.confs.map((c,i)=>[c,i]).filter(([c])=>st.div==='all'||c.div===st.div);
  $('#setupBody').innerHTML=`
    <div class="su-head"><div><div class="eyebrow">New dynasty · slot ${st.slot}</div><div class="h1">${st.mode==='rtg'?'Road to Glory':'Pick your program'}</div></div><button class="btn ghost sm" id="setBack">Back</button></div>
    <div class="card"><div class="setrow"><span class="eyebrow">Mode</span><div class="seg" id="modeSeg"><button data-v="coach" aria-pressed="${st.mode!=='rtg'}">Coach a program</button><button data-v="rtg" id="modeRtg" aria-pressed="${st.mode==='rtg'}">Road to Glory</button></div></div></div>
    <div class="card su-opts"><div class="grid2 su-names">
      <div class="field-row"><label for="coachName">Coach name</label><input type="text" id="coachName" maxlength="24" placeholder="Coach Merchant" value="${esc(st.coach)}"></div>
      <div class="field-row"><label for="dynName">Dynasty name</label><input type="text" id="dynName" maxlength="28" placeholder="My Dynasty" value="${esc(st.name)}"></div></div>
      <div class="setrow"><span class="eyebrow">Difficulty</span><div class="seg" id="setDiff">${[[0,'Rookie'],[1,'Varsity'],[2,'All-American'],[3,'Heisman']].map(([v,l])=>`<button data-v="${v}" aria-pressed="${v===st.diff}">${l}</button>`).join('')}</div></div></div>
    <div class="card"><div class="setrow"><span class="eyebrow">League</span><div class="seg" id="leagueSeg">${[['ncaa','All FBS & FCS'],['original','Original schools'],['pack','Load a team pack']].map(([v,l])=>`<button data-v="${v}" aria-pressed="${st.league===v}">${l}</button>`).join('')}</div></div>
      <p class="note">${st.league==='ncaa'?`${L.teams.length} Division I programs in ${L.confs.length} conferences, with real colors and rivalries. ${st.L.pack?`Rosters from ${esc(st.L.pack.name)}.`:'Players are generated; you can import real rosters later.'}`:st.league==='pack'?'Your team pack is loaded.':'32 original schools you can rename and recolor.'}</p>${typeof packSetupHTML==='function'?packSetupHTML(st):''}</div>
    ${st.mode==='rtg'?rtgCreateHTML(st):`<div class="su-filter">
      <div class="su-q"><input type="search" id="teamQ" placeholder="Search schools, mascots, stadiums" value="${esc(st.q)}" autocomplete="off" aria-label="Search schools"></div>
      ${L.teams.some(isFCS)?`<div class="chips" id="divChips">${[['FBS','FBS'],['FCS','FCS'],['all','All Division I']].map(([v,l])=>`<button class="chipbtn" data-v="${v}" aria-pressed="${st.div===v}">${l}</button>`).join('')}</div>`:''}
      <div class="chips scrollx" id="confChips"><button class="chipbtn" data-v="all" aria-pressed="${st.conf==='all'}">All conferences</button>${confs.map(([c,i])=>`<button class="chipbtn" data-v="${i}" aria-pressed="${String(i)===st.conf}">${esc(c.name)}</button>`).join('')}</div>
      <div class="setrow"><span class="eyebrow" id="teamCount"></span><div class="seg" id="sortSeg">${[['prestige','Prestige'],['ovr','Overall'],['name','A–Z']].map(([v,l])=>`<button data-v="${v}" aria-pressed="${st.sort===v}">${l}</button>`).join('')}</div></div></div>
    <div class="teampick" id="teamGrid"></div>
    <button class="btn ghost wide" id="customProg">Create a school</button>`}`;
  renderTeamGrid();
  on('setBack',showSlots);
  $('#coachName').oninput=e=>st.coach=e.target.value;$('#dynName').oninput=e=>st.name=e.target.value;
  document.querySelectorAll('#setDiff button').forEach(b=>b.onclick=()=>{st.diff=+b.dataset.v;renderSetupKeep()});
  document.querySelectorAll('#leagueSeg button').forEach(b=>b.onclick=()=>{const v=b.dataset.v;
    if(v==='original'){st.L=genLeague();st.league=v;st.conf='all';st.div='all';renderSetupKeep()}
    else if(v==='ncaa'){st.L=genNCAALeague();if(typeof packAutoApply==='function')packAutoApply(st.L);st.league=v;st.conf='all';st.div='FBS';renderSetupKeep()}
    else openPackImport(st.L,()=>{st.league='pack';renderSetupKeep()},true)});
  document.querySelectorAll('#modeSeg button').forEach(b=>b.onclick=()=>{st.mode=b.dataset.v;renderSetupKeep()});
  if(st.mode==='rtg'){rtgSetupBind(st);if(typeof packSetupBind==='function')packSetupBind(st);return}   /* Road to Glory (05i) */
  document.querySelectorAll('#divChips button').forEach(b=>b.onclick=()=>{st.div=b.dataset.v;st.conf='all';renderSetupKeep()});
  document.querySelectorAll('#confChips button').forEach(b=>b.onclick=()=>{st.conf=b.dataset.v;renderSetupKeep()});
  document.querySelectorAll('#sortSeg button').forEach(b=>b.onclick=()=>{st.sort=b.dataset.v;renderSetupKeep()});
  $('#teamQ').oninput=e=>{st.q=e.target.value;renderTeamGrid()};
  const ac2=$('#confChips [aria-pressed="true"]');if(ac2&&st.conf!=='all'){const r=$('#confChips');r.scrollLeft=ac2.offsetLeft-r.offsetLeft-16}
  on('customProg',openCustomProgram);if(typeof packSetupBind==='function')packSetupBind(st);
}
function renderSetupKeep(){const y=$('#setup .scroll').scrollTop;renderSetup();$('#setup .scroll').scrollTop=y}
function openTeamDetail(id){
  const L=SETUP.L,t=L.teams[id];applyTeamTheme(t);
  const top=t.roster.slice().sort((a,b)=>ovr(b)-ovr(a)).slice(0,5);const riv=t.rival!=null?L.teams[t.rival]:null;const [fc,fl]=fitOf(t);
  const kp=(l,v)=>{const o=tOvr99(v);return `<div><em>${l}</em><b>${o}</b>${meterHTML((o-40)/59*100,t.c1)}</div>`};
  openModal(`<div class="td-hero" style="--c1:${t.c1};--c2:${t.c2};--d:${deepC(t)}"><span class="td-wm" aria-hidden="true">${esc(t.abbr)}</span>${badge(t,'xl')}<div class="td-id"><div class="eyebrow">${esc(confName(t.conf,L))} · ${t.div}</div><div class="h2">${esc(t.city)}</div><div class="td-m">${esc(t.name)}</div><div class="td-tags">${starsHTML(t.prestige)}${fl?`<span class="tag ${fc}">${fl}</span>`:''}</div></div></div>
    <div class="kpis td-k">${kp('Overall',teamOvr(t))}${kp('Offense',offOvr(t))}${kp('Defense',defOvr(t))}</div>
    <div class="list">
      <div class="lrow"><span class="note">Stadium</span><span>${esc(t.stadium)} · ${(t.cap/1000).toFixed(0)}K seats</span></div>
      ${typeof fsBand==='function'?`<div class="lrow"><span class="note">Band</span><span class="td-band">${esc(fsBand(t,L).name)}</span></div>`:''}
      <div class="lrow"><span class="note">Rival</span><span>${riv?esc(riv.city)+' · '+esc(t.trophy):'None'}</span></div>
      <div class="lrow"><span class="note">AD expectation</span><span>${adTarget(t)}+ wins a season</span></div>
    </div>
    <div><div class="eyebrow" style="margin-bottom:4px">Best players</div><div class="list">${top.map(p=>`<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))} · ${yrStr(p)}</span></span>${ovrTag(p)}</div>`).join('')}</div></div>
    <div class="btns cta"><button class="btn" id="coachHere">Coach here</button><button class="btn ghost" id="tdEdit">Edit look</button><button class="btn ghost" id="tdX">Back</button></div>`);
  on('tdX',()=>{closeModal();UI.apply(null)});on('tdEdit',()=>openEditor(id,()=>openTeamDetail(id),SETUP.L));
  on('coachHere',()=>startDynasty(id));
}
/* create-a-school (10c school builder): name, colors, badge, stadium style, and the team it replaces */
function openCustomProgram(){openSchoolBuilder({mode:'create',L:SETUP.L})}
function startDynasty(id){
  const st=SETUP,L=st.L;closeModal();
  L.user=id;L.coach.name=st.coach.trim()||'Coach';L.name=st.name.trim()||`${L.teams[id].city} Dynasty`;L.settings.diff=st.diff;L.coach.schools=[id];
  const t=L.teams[id];L.fac={stadium:clamp(t.prestige-1,1,5),training:clamp(t.prestige-1,1,5),rehab:clamp(t.prestige-2,1,5)};
  L.captains=t.roster.filter(p=>p.yr>=3).sort((a,b)=>ovr(b)-ovr(a)).slice(0,2).map(p=>p.id);
  ensureCareer(L);if(t.staff)L.staff={oc:t.staff.oc,dc:t.staff.dc};   /* you inherit the school's coordinators */
  L.coach.sal=coachSalary('hc',3,t);L.coach.yrs=5;setBudget(L,true);setHomecoming(L);seedRecords(L);
  L.news=[{t:`${L.coach.name} is introduced as head coach of ${teamName(t)} on a 5-year deal. The AD expects ${adTarget(t)}+ wins. Player budget: ${money(L.budget.total)}.`,good:true}];
  LG=L;SLOT=st.slot;SETUP=null;const go=()=>{applyStyle();saveNow(true);showHub('home')};
  /* real-season mode (03b): replaying the finished weeks takes a few seconds on a phone, so say so first */
  const rm=typeof realSetupMode==='function'?realSetupMode(st):0;   /* 02c: 1 real season with results, 2 the real schedule from its first week */
  if(rm&&typeof realSetupOn==='function'&&realSetupOn(st)){showLoading(rm===1?'Loading the real season…':'Loading the real schedule…');setTimeout(()=>{try{realSeasonStart(L,null,{fresh:rm===2})}catch(e){console.error(e);toast('The real season could not be loaded')}go()},60);return}
  go();
}

/* ---------- hub ---------- */
/* Six destinations (the tab bar), each with its own sub-tabs. Every screen keeps its old key, so showHub('rankings') still works. */
const VIEWS={home:'Home',team:'Roster',stats:'Stats',medical:'Medical',dev:'Training',playbook:'Playbook',practice:'Practice',schedule:'Schedule',rankings:'Rankings',playoff:'Playoff',feed:'News',league:'League',recruit:'Recruiting',program:'Program',history:'History',records:'Records',hof:'Hall of Fame',settings:'Settings',help:'How to play'};
const NAV=[['home','Home',['home']],['team','Team',['team','stats','medical','dev','playbook']],['season','Season',['schedule','rankings','playoff','feed','league']],['recruit','Recruiting',['recruit']],['program','Program',['program','history','records','hof']],['more','More',['settings','practice','help']]];
const TABS=NAV.flatMap(n=>n[2].map(v=>[v,VIEWS[v]]));
const NAV_LAST={};
const NAV_ICO={home:'<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  team:'<path d="M9 4h6l4.5 2.5L18 11l-2-.8V20H8v-9.8l-2 .8-1.5-4.5zM9 4a3 3 0 0 0 6 0"/>',
  season:'<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  recruit:'<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',
  program:'<path d="M7 4h10v4.5a5 5 0 0 1-10 0zM17 5.5h2.5a2.5 2.5 0 0 1-2.8 4.2M7 5.5H4.5a2.5 2.5 0 0 0 2.8 4.2M12 13.5V17M8.5 20h7l-.8-3h-5.4z"/>',
  more:'<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>'};
const navOf=v=>NAV.find(n=>n[2].includes(v))||NAV[0];
function showHub(tab){
  const prev=TAB,wasHidden=$('#hub').hidden;if(tab==='roster')tab='team';
  if(tab&&tab!=='rankings'&&typeof cfpClose==='function'&&$('#cfpShow'))cfpClose(true);
  if(tab&&typeof cfeClose==='function'&&$('#cfe'))cfeClose();   /* 04m: leaving for another screen drops an open CFP editor */
  invalidate();hideAll();if(tab&&VIEWS[tab])TAB=tab;if(LG.rtg&&(TAB==='recruit'||TAB==='program'))TAB='home';S.phase='hub';applyStyle();ensureCareer(LG);
  if(typeof cmNav==='function')cmNav();   /* 04l: More › Commissioner while commissioner mode is on */
  const u=T(LG.user);applyTeamTheme(u);
  const ap=rankOf(u.id),cfp=u.div==='FBS'?cfpOf(u.id):null,top=$('#hubTop');top.style.setProperty('--hd',deepC(u));
  /* header: a lower third in team colour (logo, school, nickname, record, conference record, rank) over a strap with the
     coach and the resources, all on the stadium backdrop (04f hubBackdrop) */
  const me=LG.rtg&&typeof rtgMe==='function'?rtgMe():null,cn=LG.coach.name&&LG.coach.name!=='Coach'?LG.coach.name:'';
  const res=LG.rtg?[['Skill points',LG.rtg.sp],['NIL earnings',money(LG.rtg.nil.cash)]]:[['Coaching credits',LG.credits],['NIL budget',money(LG.nil)]];
  top.innerHTML=`<div class="ht-band">${badge(u,'lg')}<div class="who"><small>${LG.season} · ${esc(weekLabel(LG))} · ${esc(confName(u.conf))}</small><b>${esc(u.city)}</b><span class="nick">${esc(u.name)}</span></div>
    <div class="ht-stats"><div><em>Record</em><b>${recStr(u)}</b></div><div><em>Conf</em><b>${u.rec.cw}–${u.rec.cl}</b></div><div class="${ap?'g':''}"><em>${u.div==='FCS'?'FCS':'AP'}</em><b>${ap?'#'+ap:'NR'}</b></div>${cfp?`<div class="g"><em>CFP</em><b>#${cfp}</b></div>`:''}</div></div>
    <div class="ht-sub"><span class="ht-coach">${me?`<em>${esc(me.pos)} #${me.num}</em><b>${esc(fullName(me))}</b>`:`<em>Head coach</em>${cn?`<b>${esc(cn)}</b>`:'<button class="ht-name" id="htName">Add your name</button>'}`}</span>${res.map(([l,v])=>`<span class="ht-res"><em>${l}</em><b>${v}</b></span>`).join('')}</div>`;
  on('htName',renameCoach);
  if(typeof hubBg==='function')hubBg(u);   // 08w: the user's own 3D stadium (the painted one until its snapshot is ready)
  else{const bg=hubBackdrop(u),h=$('#hub');if(h._bg!==bg){h._bg=bg;h.style.setProperty('--hub-bg',bg?`url(${bg})`:'none')}}
  hubTicker();
  const nav=LG.rtg?NAV.filter(([k])=>k!=='recruit'&&k!=='program'):NAV,cur=navOf(TAB);NAV_LAST[cur[0]]=TAB;   /* Road to Glory: the coach-only screens are the CPU coach's */
  $('#tabs').innerHTML=nav.map(([k,l,vs])=>`<button role="tab" id="tab-${k}" aria-selected="${cur[0]===k}"><svg viewBox="0 0 24 24" aria-hidden="true">${NAV_ICO[k]}</svg><span>${k==='home'&&LG.rtg?'Career':l}</span>${k==='home'&&LG.event?'<span class="dot" aria-label="Decision waiting"></span>':''}</button>`).join('');
  /* tab switches go through a broadcast wipe (10d tvWipe: the swap happens while the band covers the screen) */
  const tabGo=(to,keep)=>{const go=()=>{showHub(to);if(!keep)$('#hubScroll').scrollTop=0};if(to!==TAB&&typeof tvWipe==='function')tvWipe('tab',go);else go()};
  $('#tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{const n=NAV.find(x=>x[0]===b.id.slice(4));const same=n===navOf(TAB);tabGo(same?n[2][0]:NAV_LAST[n[0]]||n[2][0])});
  const sub=$('#subtabs');sub.hidden=cur[2].length<2;
  sub.innerHTML=cur[2].length<2?'':cur[2].map(v=>`<button role="tab" id="sub-${v}" aria-selected="${TAB===v}">${VIEWS[v]}</button>`).join('');
  sub.querySelectorAll('button').forEach(b=>b.onclick=()=>tabGo(b.id.slice(4)));
  const hb=$('#hubBody');
  hb.innerHTML=({home:hubHome,schedule:hubSchedule,rankings:hubRankings,playoff:hubPlayoff,feed:hubFeed,team:hubTeam,medical:hubMedical,dev:hubDev,recruit:hubRecruit,program:hubProgram,history:hubHistory,records:hubRecords,hof:hubHof,stats:hubStats,league:hubLeague,settings:hubSettings,help:hubHelp,playbook:hubPlaybook,practice:hubPractice,commish:hubCommish})[TAB]();
  bindHub();$('#hub').hidden=false;applyAccess();
  const sb=$('#sub-'+TAB);if(sb)sub.scrollLeft=sb.offsetLeft-sub.offsetLeft-(sub.clientWidth-sb.offsetWidth)/2;
  /* tab changes slide in from the side they come from; same-tab refreshes (settings toggles, upgrades) don't animate */
  hb.classList.remove('fade','fwd','back');
  if(wasHidden||prev!==TAB){const d=TABS.findIndex(x=>x[0]===TAB)-TABS.findIndex(x=>x[0]===prev);void hb.offsetWidth;hb.classList.add('fade');if(!wasHidden&&d)hb.classList.add(d>0?'fwd':'back')}
  if(DEV_PEND!=null&&TAB==='home')setTimeout(devRepHome,400);
}
function rerender(){const y=$('#hubScroll').scrollTop;showHub();$('#hubScroll').scrollTop=y}

/* next-game card, split in both teams' colors: ranks, records, line, win odds, kickoff, forecast (home tab + pregame) */
function gameHero(g,wi,extra,link){
  const u=T(LG.user),opp=T(g.h===LG.user?g.a:g.h),home=g.h===LG.user&&!g.neutral,site=home?1:g.neutral?0:-1,w=LG.weeks[wi];
  const wp=winProb(u,opp,site),sp=pointSpread(u,opp,site),venue=g.neutral?g.site||'Neutral site':(home?u:opp).stadium;
  const side=(t,c)=>{const r=rankOf(t.id);return `<div class="ng-t ${c}"${link?` data-team="${t.id}"`:''}>${badge(t,'xl')}<div class="tx"><small>${r?`<i>#${r}</i> · `:''}${recStr(t)} · ${t.rec.cw}–${t.rec.cl} ${esc(confName(t.conf))}</small><b>${esc(t.city)}</b><em><span class="nk">${esc(t.name)}</span><span class="ov">OVR ${tOvr99(teamOvr(t))}</span></em></div></div>`};
  return `<div class="card ng" style="--a:${deepC(u)};--b:${deepC(opp)};--a1:${u.c1};--b1:${opp.c1}">
    <div class="ng-bar">${netWM(netFor(g),'ng')}<span class="ng-wk">${esc(w?w.label:'')}<span class="st"> · ${g.neutral?'Neutral':home?'Home':'Away'}</span></span><span class="ng-ko">${typeof gDate==='function'&&!g.post?`<small>${esc(dateStr(gDate(LG,g,wi)))} · </small>${esc(koStr(g).replace(/ ET$/,''))}`:esc(KICK[g.slot]||g.slot||'')} <small>ET</small></span></div>
    <div class="ng-mu">${side(u,'a')}<div class="ng-mid"><span class="at">${home||g.neutral?'VS':'AT'}</span><span class="ln">${esc(lineStr(u,opp,sp))}</span></div>${side(opp,'b')}</div>
    <div class="ng-wp" style="--w:${(wp*100).toFixed(1)}%"><b>${wpP(wp)}%</b><span class="bar"><i></i><i></i></span><b>${100-wpP(wp)}%</b><em>Win odds</em></div>
    <div class="ng-meta"><span>${WX_ICON[g.wx]||''} ${esc(g.wx||'Clear')} · ${fcTemp(g,wi)}°</span><span>${esc(venue||'')}</span>${gameFlags(LG,g,wi).map(([c,l])=>`<span class="tag ${c}">${esc(l)}</span>`).join('')}</div>
    ${extra||''}</div>`;
}
function hubHome(){
  if(LG.rtg)return rtgHome();   /* Road to Glory career hub (05i) */
  if(LG.phase==='offseason')return hubOffseason();
  const u=T(LG.user),w=LG.weeks[LG.week],g=userGameThisWeek();
  let main='';
  if(LG.live&&g){const o=T(LG.live.opp);main+=`<div class="card hero lvc"><div class="eyebrow"><i class="onair"></i>Game in progress · ${esc(w?w.label:'')}</div>
    <div class="lvs">${badge(u,'lg')}<b>${LG.live.score[0]}</b><span>${LG.live.ot?'OT':qName(LG.live.q)+' · '+fmtClock(LG.live.clock)}</span><b>${LG.live.score[1]}</b>${badge(o,'lg')}</div>
    <div class="lvn"><span>${esc(u.city)}</span><span>${esc(o.city)}</span></div>
    <div class="btns"><button class="btn" id="resumeGame">Resume game</button><button class="btn ghost" id="abandonGame">Sim the rest</button></div></div>`}
  else if(g)main+=gameHero(g,LG.week,`<div class="btns ng-act"><button class="btn" id="playGame">${ICO.play}Play game</button><button class="btn ghost" id="simGame">Sim game</button></div>`,true);
  else if(w){
    main+=`<div class="card bye"><div class="eyebrow">${esc(w.label)}</div><div class="h2">${LG.week>=LG.R?'Your season is over. The postseason goes on.':'Bye week'}</div><div class="list">${w.games.slice(0,6).map(x=>`<div class="lrow"><span class="l">${tcell(T(x.h))} <span class="note">vs</span> ${tcell(T(x.a))}</span><span class="note">${esc(x.tag||'')}</span></div>`).join('')}</div><button class="btn" id="advWeek">Sim ${esc(w.label)}</button></div>`;
  }
  const tgt=adTarget(u),R=LG.R||13,[hsN,hsC]=hotSeat(LG.coach.security);
  const cs=confStandings(LG,u.conf),cpos=cs.findIndex(t=>t.id===LG.user)+1,ap=rankOf(u.id),cfp=u.div==='FBS'?cfpOf(u.id):null;
  const track=LG.weeks.slice(0,R).map((wk,i)=>{const x=wk.games.find(z=>z.h===LG.user||z.a===LG.user);const c=!x?'bye':x.hs==null?'':((x.h===LG.user?x.hs>x.as:x.as>x.hs)?'w':'l');return `<i class="${c}${i===LG.week?' now':''}"></i>`}).join('');
  const season=`<div class="card sp"><div class="sp-top"><div><div class="eyebrow">${LG.season} season</div><div class="sp-wk">${LG.week<R?`${esc(w&&w.label||'Week '+(LG.week+1))}<small>${LG.week+1} of ${R}</small>`:esc(w?w.label:'Postseason')}</div></div>
    <div class="sp-k"><div><em>Record</em><b>${recStr(u)}</b></div>${cpos?`<div><em>${esc(confName(u.conf))}</em><b>${ordinal(cpos)}</b></div>`:''}<div class="${ap?'g':''}"><em>${u.div==='FCS'?'FCS':'AP'}</em><b>${ap?'#'+ap:'NR'}</b></div>${cfp?`<div class="g"><em>CFP</em><b>#${cfp}</b></div>`:''}</div></div>
    <div class="sp-track" aria-hidden="true">${track}</div><div class="sp-foot"><span>AD expects ${tgt}+ wins</span><span class="${hsC==='hot'?'res-l':''}">Hot seat: ${esc(hsN.toLowerCase())}</span></div></div>`;
  const news=LG.news.length?`<div class="card news"><div class="news-h"><span class="eyebrow">This week</span><button class="linkbtn" id="homeNews">All news</button></div><div class="list">${LG.news.slice(0,3).map((n,i)=>`<div class="lrow${i?'':' lead'}"><span>${esc(n.t)}${newsBadge(n)}</span></div>`).join('')}</div></div>`:'';
  return tourHTML()+main+(typeof cfpHomeHTML==='function'?cfpHomeHTML():'')+decisionHTML()+`<div class="grid2">${season}${news}</div>`+(typeof rcHomeCard==='function'?rcHomeCard():'');
}
/* weekly front-office decision: a card on Home instead of a popup; the answer stays on the card until next week */
function decisionHTML(){
  const r=LG.evRes;if(r&&r.wk===LG.week&&r.season===LG.season)return `<div class="card dec done"><div class="eyebrow">Decision made</div><div class="h2">${esc(r.title)}</div><p class="note">${esc(r.msg)}</p></div>`;
  const e=LG.event;if(!e)return '';const ev=EVENTS[e.k],p=T(LG.user).roster.find(x=>x.id===e.pid);if(!ev||!p)return '';
  return `<div class="card dec"><div class="eyebrow">Your call</div><div class="h2">${esc(ev.text(p))}</div><div class="btns">${ev.opts.map((o,i)=>`<button class="btn sm ${i?'ghost':''}" id="evo-${i}">${esc(o[0])}</button>`).join('')}</div></div>`;
}
function bindDecision(){
  const e=LG.event;if(!e||!EVENTS[e.k])return;const ev=EVENTS[e.k],p=T(LG.user).roster.find(x=>x.id===e.pid);if(!p)return;
  ev.opts.forEach((o,i)=>on('evo-'+i,()=>{const msg=o[1](LG,p);LG.fan=clamp(LG.fan,0,100);LG.morale=clamp(LG.morale,0,100);LG.event=null;LG.evRes={wk:LG.week,season:LG.season,title:o[0],msg};saveNow();haptic('success');rerender()}));
}
/* first-run tour: four short cards at the top of Home, once per device */
const TOUR=[['Home','Play or sim this week’s game here.'],['Recruiting','Spend your weekly hours on prospects, or let your staff do it.'],['Program','Staff, facilities, practice plan and uniforms.'],['Settings','Under More: difficulty, quarter length and how much of each game you play.']];
let TOUR_I=0;
function tourHTML(){
  if(LG.rtg||LG.phase!=='regular'||KV.get('gl.tourDone'))return '';const [h,d]=TOUR[TOUR_I];
  return `<div class="card tour" aria-live="polite"><div class="tour-top"><span class="tour-dots" aria-label="Tip ${TOUR_I+1} of ${TOUR.length}">${TOUR.map((x,i)=>`<i class="${i===TOUR_I?'on':''}"></i>`).join('')}</span><button class="linkbtn" id="tourSkip">Skip</button></div>
    <div class="h2">${h}</div><p class="note">${d}</p><div class="btns"><button class="btn sm" id="tourNext">${TOUR_I<TOUR.length-1?'Next':'Got it'}</button></div></div>`;
}
function bindTour(){
  const done=()=>{try{KV.set('gl.tourDone','1')}catch(e){}TOUR_I=0;rerender()};
  on('tourSkip',done);on('tourNext',()=>{if(TOUR_I<TOUR.length-1){TOUR_I++;rerender()}else done()});
}
/* league-wide cards that used to crowd Home now live in Season › News */
function leagueNewsHTML(){
  const u=T(LG.user),cs=confStandings(LG,u.conf);
  const heis=LG.heisman&&typeof heisCeremonyHTML==='function'?heisCeremonyHTML(LG.heisman):LG.heismanWatch&&LG.heismanWatch.length?`<div class="card"><div class="eyebrow">Heisman watch</div><div class="list">${LG.heismanWatch.map((h,i)=>`<div class="lrow"><span class="l"><span class="rank">${i+1}</span>${badge(T(h.team),'sm')}${typeof awPh==='function'?awPh(h,36,''):''}<span><b>${esc(h.name)}</b> <span class="note">${h.pos}</span><br><small class="note">${esc(h.line)}</small></span></span></div>`).join('')}</div></div>`:'';
  const potw=LG.potw?`<div class="card"><div class="eyebrow">${confName(u.conf)} player of the week</div><div class="tname">${badge(T(LG.potw.team))}<span><b>${esc(LG.potw.name)}</b> · ${LG.potw.pos} · ${esc(T(LG.potw.team).city)}</span></div></div>`:'';
  const lw=LG.lastWeek?`<div class="card"><div class="eyebrow">Around the league · ${esc(LG.lastWeek.label)}</div><div class="list">${LG.lastWeek.games.filter(x=>x.h===LG.user||x.a===LG.user||(x.tag&&!/First Round|Second Round/.test(x.tag))||x.upset||((x.rh||x.ra)&&T(x.h).div===u.div)||T(x.h).conf===u.conf).sort((a,b)=>((b.h===LG.user||b.a===LG.user)-(a.h===LG.user||a.a===LG.user))||(!!(b.rh||b.ra)-!!(a.rh||a.ra))).slice(0,14).map(x=>{const hw=x.hs>x.as;return `<div class="lrow"><span class="l">${tcell(T(x.h),(x.rh?'#'+x.rh+' ':'')+T(x.h).city)}<b class="${hw?'res-w':''}">${x.hs}</b><span class="note">–</span><b class="${!hw?'res-w':''}">${x.as}</b>${tcell(T(x.a),(x.ra?'#'+x.ra+' ':'')+T(x.a).city)}</span>${x.upset?'<span class="tag hot">Upset</span>':x.tag?`<span class="note">${esc(x.tag)}</span>`:''}</div>`}).join('')}</div></div>`:'';
  const news=LG.news.length?`<div class="card news"><div class="eyebrow">Program news</div><div class="list">${LG.news.slice(0,8).map((n,i)=>`<div class="lrow${i?'':' lead'}"><span>${esc(n.t)}${newsBadge(n)}</span></div>`).join('')}</div></div>`:'';
  const conf=`<div class="card"><div class="eyebrow">${confName(u.conf)} standings</div><div class="tw"><table><thead><tr><th>Team</th><th class="n">Conf</th><th class="n">All</th></tr></thead><tbody>${cs.map(t=>`<tr class="${t.id===LG.user?'me':''}"><td class="tn">${tcell(t)}</td><td class="n">${t.rec.cw}–${t.rec.cl}</td><td class="n">${recStr(t)}</td></tr>`).join('')}</tbody></table></div></div>`;
  return `<div class="grid2">${news}${lw||conf}</div>`+gameOfWeek()+`<div class="grid2">${heis}${potw}${lw?conf:''}</div>`;
}
/* the schedule: week, real date and kickoff (ET), opponent and site, flags, then the result or the forecast */
const wkShort=(w,i)=>w.kind!=='reg'?'Post':w.label==='Rivalry Week'?'Rivalry':String(w.label||'').replace(/^Week /,'Wk ')||'Wk '+(i+1);
function hubSchedule(){
  const dt=(g,i)=>typeof gDate==='function'?dateStr(gDate(LG,g,i)):'';
  const all=LG.weeks.map((w,i)=>[w,i]);if(Array.isArray(LG.lateGames))for(const g of LG.lateGames)if(g.h===LG.user||g.a===LG.user)all.push([{label:'Army–Navy',kind:'late',games:[g]},-1]);
  const rows=all.map(([w,i])=>{const mine=w.games.filter(x=>x.h===LG.user||x.a===LG.user);
    if(!mine.length)return w.kind==='reg'?`<tr class="${i===LG.week?'me':''}"><td>${esc(wkShort(w,i))}<small class="sd">${typeof calSat==='function'?esc(dateStr(calSat(LG,i))):''}</small></td><td class="note">Bye week</td><td></td></tr>`:'';
    return mine.map(g=>{const home=g.h===LG.user,opp=T(home?g.a:g.h);
    let res='';if(g.hs!=null){const us=home?g.hs:g.as,them=home?g.as:g.hs;res=`<span class="${us>them?'res-w':'res-l'}">${us>them?'W':'L'} ${us}–${them}</span>`}
    else res=`${i===LG.week?'<span class="tag blue">Next</span> ':''}<span class="note sx">${WX_ICON[g.wx]||''}${g.tf!=null?` ${g.tf}°`:''}</span>`;
    const fl=gameFlags(LG,g,i<0?LG.week:i).filter(f=>f[1]!=='Conference game'&&!(g.post&&f[1].startsWith(g.date||'~'))).map(([c,l])=>`<span class="tag ${c}">${esc(l)}</span>`).join(' ');
    const when=g.post?esc(g.date||''):`${esc(dt(g,i))}${g.ko!=null||!g.post?`<small class="sk">${esc(typeof koStr==='function'?koStr(g):'')}</small>`:''}`;
    const site=g.neutral?(g.site||'Neutral site'):'';
    return `<tr class="${i===LG.week?'me':''}"><td>${esc(i<0?'Late':wkShort(w,i))}<small class="sd">${when}</small></td><td><div class="tname">${g.neutral?'vs':home?'vs':'at'} ${badge(opp,'sm')}<span>${esc(rankTag(opp.id)+teamName(opp))}</span></div>${site?`<div class="note ss">${esc(site)}</div>`:''}${fl?`<div class="tags" style="margin-top:4px">${fl}</div>`:''}</td><td class="n">${res}</td></tr>`}).join('')}).join('');
  const c=typeof calOf==='function'?calOf(LG):null;
  return `<div class="card"><div class="h2">${LG.season} schedule</div>${c?`<p class="note">${LG.realSeason?`The real ${LG.realSeason.season} schedule · `:''}${esc(dateStr(c.s0,true))} to ${esc(dateStr(c.last,true))} · kickoffs in Eastern time</p>`:''}<div class="tw"><table class="sched"><thead><tr><th>Week</th><th>Opponent</th><th class="n">Result</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
let RANK_DIV=null;
let RANK_MODE='top',RES_WEEK=null,RES_FILTER='all';
/* résumé hint against one poll: record vs that poll's Top 25 and the best win */
function rankHint(id,list,pre){
  const pos={};list.slice(0,25).forEach((x,i)=>pos[x]=i+1);const pw=LG.power||{};let w=0,l=0,best=null;
  for(const wk of LG.weeks)for(const g of wk.games){if(g.hs==null||(g.h!==id&&g.a!==id))continue;const o=g.h===id?g.a:g.h,won=winner(g)===id;
    if(pos[o]){if(won)w++;else l++}
    if(won&&(best==null||(pos[o]||99)<(pos[best]||99)||((pos[o]||99)===(pos[best]||99)&&(pw[o]||0)>(pw[best]||0))))best=o}
  const bw=best==null?'':`beat ${pos[best]?'#'+pos[best]+' ':''}${esc(T(best).abbr)}`;
  return w+l?`${w}–${l} vs ${pre}Top 25${bw?' · '+bw:''}`:bw?bw[0].toUpperCase()+bw.slice(1):(T(id).rec.l?'No wins yet':'');
}
function hubRankings(){
  const u=T(LG.user),hasF=LG.teams.some(isFCS),cfp=RANK_MODE==='cfp',pdiv=RANK_DIV||u.div,div=cfp?'FBS':pdiv;const list=(div==='FCS'?LG.rankF:LG.rank)||[];
  const toggle=hasF&&!cfp?`<div class="chips" id="rankDiv">${['FBS','FCS'].map(d=>`<button class="chipbtn" data-v="${d}" aria-pressed="${div===d}">${d}</button>`).join('')}</div>`:'';
  const modes=`<div class="seg" id="rankMode">${[['top',pdiv==='FCS'?'FCS Top 25':'AP Top 25'],['cfp','CFP'],['all','All teams'],['res','Results']].map(([k,l])=>`<button data-v="${k}" aria-pressed="${RANK_MODE===k}">${l}</button>`).join('')}</div>`;
  const ri=id=>(LG.rinfo||{})[id]||{};
  const bestTxt=id=>{const r=ri(id);if(r.best==null)return '—';const o=T(r.best),rk=rankOf(r.best);return `${rk?'#'+rk+' ':''}${esc(o.abbr)} (+${r.bestM})`};
  const worstTxt=id=>{const r=ri(id);if(r.worst==null)return '—';const o=T(r.worst),rk=rankOf(r.worst);return `${rk?'#'+rk+' ':''}${esc(o.abbr)} (${r.worstM})`};
  const pw=r=>r.pow!=null?(r.pow>0?'+':'')+r.pow:'—';
  const row=(id,i,full)=>{const t=T(id),r=ri(id);return `<tr class="${id===LG.user?'me':''}"><td class="n">${i+1}${i<25?rankMove(id,i,div):''}</td><td>${tcell(t,teamName(t))}</td><td class="n">${recStr(t)}</td><td class="n">${r.vr?r.vr[0]+'–'+r.vr[1]:'—'}</td><td class="note hide-s">${bestTxt(id)}</td>${full?`<td class="note hide-s">${worstTxt(id)}</td>`:''}<td class="n">${r.sos||'—'}</td><td class="n">${pw(r)}</td></tr>`};
  const head=full=>`<thead><tr><th class="n">#</th><th>Team</th><th class="n">Rec</th><th class="n">vs Top 25</th><th class="hide-s">Best win</th>${full?'<th class="hide-s">Worst loss</th>':''}<th class="n">SOS</th><th class="n">Power</th></tr></thead>`;
  /* AP / CFP Top 25 metrics: rank (+movement) and team stay pinned while the résumé columns scroll sideways on a phone.
     SOS rank, best win, worst loss and power come from L.rinfo; one pass over the season's games adds the scores, the record
     against this poll's own Top 25, and an opponent-quality pick when rinfo has none yet. */
  const pollTab=(lst,prevL,pre)=>{
    const top=lst.slice(0,25),pos={},M={},pwr=LG.power||{},seeds=pre&&LG.cfp&&LG.cfp.seeds||[],cfpV=seeds.length>0;
    top.forEach((id,i)=>{pos[id]=i+1;M[id]={v:[0,0],b:null,w:null}});
    const qual=o=>pwr[o]!=null?+pwr[o]:ri(o).pow!=null?ri(o).pow:-(pos[o]||99);
    for(const wk of LG.weeks)for(const g of wk.games){if(g.hs==null)continue;
      for(const [id,o,f,a] of [[g.h,g.a,g.hs,g.as],[g.a,g.h,g.as,g.hs]]){const m=M[id];if(!m)continue;const r=ri(id),x={o,f,a};
        if(f>a){if(pos[o])m.v[0]++;if(r.best!=null?o===r.best&&(!m.b||f-a===r.bestM):!m.b||qual(o)>qual(m.b.o))m.b=x}
        else{if(pos[o])m.v[1]++;if(r.worst!=null?o===r.worst&&(!m.w||f-a===r.worstM):!m.w||qual(o)<qual(m.w.o))m.w=x}}}
    const opp=x=>`<b>${pos[x.o]?'#'+pos[x.o]+' ':''}${esc(T(x.o).abbr)}</b> ${x.f}–${x.a}`,pg=(n,gp)=>gp?(n/gp).toFixed(1):'—';
    const rows=top.map((id,i)=>{const t=T(id),r=ri(id),m=M[id],gp=t.rec.w+t.rec.l,sd=seeds.indexOf(id)+1,pv=r.pow!=null?r.pow:pwr[id]!=null?+(+pwr[id]).toFixed(1):null;
      return `<tr class="${id===LG.user?'me':''}"><td class="n mrk">${i+1}${rankMove(id,i,div,prevL)}</td><td class="mtm"><div class="tname" data-team="${t.id}" style="cursor:pointer" title="${esc(teamName(t))}">${badge(t,'sm')}<span class="mab">${esc(t.abbr)}</span><span class="mct">${esc(t.city)}</span></div></td>`
        +(cfpV?`<td class="n">${sd?`<span class="tag ${sd<=4?'gold':'blue'}">${sd}</span>`:''}</td>`:'')
        +`<td class="n">${recStr(t)}</td><td class="n">${isInd(LG,t)?'—':t.rec.cw+'–'+t.rec.cl}</td><td class="n">${r.sos||'—'}</td><td>${m.b?opp(m.b):'—'}</td><td>${m.w?opp(m.w):'—'}</td>`
        +`<td class="n">${gp?m.v[0]+'–'+m.v[1]:'—'}</td><td class="n">${pv!=null?(pv>0?'+':'')+(+pv).toFixed(1):'—'}</td><td class="n">${pg(t.rec.pf,gp)}</td><td class="n">${pg(t.rec.pa,gp)}</td></tr>`}).join('');
    return `<p class="note mswipe">Swipe the table sideways for conference record, SOS, best win, worst loss, power and scoring.</p><div class="tw mtw"><table class="rtab mtab"><thead><tr><th class="n mrk">#</th><th class="mtm">Team</th>${cfpV?'<th class="n">Seed</th>':''}<th class="n">Rec</th><th class="n">Conf</th><th class="n">SOS</th><th>Best win</th><th>Worst loss</th><th class="n">vs Top 25</th><th class="n">Power</th><th class="n">PF/G</th><th class="n">PA/G</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  };
  const last=LG.week>0&&LG.weeks[LG.week-1]?LG.weeks[LG.week-1].label:'';
  let body='';
  if(RANK_MODE==='top'){
    const others=list.slice(25,35).map(id=>`${esc(T(id).city)} ${recStr(T(id))}`).join(' · ');
    body=`<div class="card"><div class="setrow"><div><div class="eyebrow">${LG.week===0&&LG.phase==='regular'?'Before Week 1':'After '+esc(last)}</div><div class="h2">${pollName(LG,div)}</div></div>${toggle}</div>${pollTab(list,null,'')}
      ${others?`<p class="note"><b>Others receiving votes:</b> ${others}</p>`:''}
      <p class="note">Voted like the media poll: each week starts from last week's ballot. A win holds a team's spot or moves it up (more for ranked, top-10 and road wins), a loss drops it by how good the opponent was and the margin, and a bye holds. A ranked team that wins falls at most two spots, and a team that beat a team with the same or a worse record is always ranked ahead of it. SOS is a rank; Power is points better than an average team; PF/G and PA/G are points scored and allowed per game.</p></div>`;
  }else if(cfp){
    body=cfpBoardHTML();   /* selection-show board and reveal (04e) */
  }else if(RANK_MODE==='all'){
    body=`<div class="card"><div class="setrow"><div class="h2">All ${div} teams · ${list.length}</div>${toggle}</div><div class="tw"><table class="rtab">${head(true)}<tbody>${list.map((id,i)=>row(id,i,true)).join('')}</tbody></table></div></div>`;
  }else{
    const done=LG.weeks.map((w,i)=>({w,i})).filter(x=>x.w.games.some(g=>g.hs!=null));const cur=RES_WEEK!=null&&LG.weeks[RES_WEEK]?RES_WEEK:(done.length?done[done.length-1].i:0);
    const wk=LG.weeks[cur];let games=wk?wk.games.slice():[];
    if(RES_FILTER==='top')games=games.filter(g=>rankOf(g.h)||rankOf(g.a));if(RES_FILTER==='conf')games=games.filter(g=>T(g.h).conf===u.conf||T(g.a).conf===u.conf);if(RES_FILTER==='div')games=games.filter(g=>T(g.h).div===div||T(g.a).div===div);
    games.sort((a,b)=>Math.min(rankOf(a.h)||99,rankOf(a.a)||99)-Math.min(rankOf(b.h)||99,rankOf(b.a)||99));
    const gl=g=>{const H=T(g.h),A=T(g.a),done=g.hs!=null,hw=done&&g.hs>g.as;return `<div class="res-g ${g.h===LG.user||g.a===LG.user?'me':''}"><div class="rt ${done&&!hw?'w':''}" data-team="${A.id}">${badge(A,'sm')}<span>${rankTag(A.id)}${esc(A.city)}</span><b>${done?g.as:''}</b></div><div class="rt ${hw?'w':''}" data-team="${H.id}">${badge(H,'sm')}<span>${rankTag(H.id)}${esc(H.city)}</span><b>${done?g.hs:''}</b></div><small class="note">${done?'Final':'Upcoming'}${g.tag?' · '+esc(g.tag):''}${g.upset?' · <span style="color:var(--hot)">Upset</span>':''}</small></div>`};
    body=`<div class="card"><div class="setrow"><div class="h2">Results · ${esc(wk?wk.label:'')}</div>${toggle}</div>
      <div class="chips" id="resWeeks">${LG.weeks.map((w,i)=>`<button class="chipbtn" data-v="${i}" aria-pressed="${i===cur}">${esc(w.label.replace('Week ','Wk '))}</button>`).join('')}</div>
      <div class="chips" id="resFilter">${[['all','All games'],['top','Top 25'],['conf','My conference'],['div',div+' only']].map(([k,l])=>`<button class="chipbtn" data-v="${k}" aria-pressed="${RES_FILTER===k}">${l}</button>`).join('')}</div>
      <div class="res-grid">${games.map(gl).join('')||'<p class="note">No games.</p>'}</div><p class="note">${games.length} games. Tap a team to open its page.</p></div>`;
  }
  return modes+body;
}
/* ---------- College Football Playoff bracket (live, or projected from today's rankings) ---------- */
function projectCFP(L){
  const champs=[];L.confs.forEach((c,i)=>{if(c.div==='FBS'&&!c.ind){const st=confStandings(L,i);if(st[0])champs.push(st[0].id)}});
  const src=ensureCFP(L).length?'cfp':'ap',s=cfpSelect(L,selOrder(L),champs,typeof cmPoN==='function'?cmPoN(L):12);
  return {seeds:s.seeds,champs,auto:s.auto,src,projected:true,r1:[],qf:[],sf:[],final:null};
}
/* projected field plus the first teams out, ranked by the order the projection uses (CFP once released, else AP) */
function cfpBubble(L,c){
  if(L.week<L.R-6||L.phase!=='regular')return '';const ord=selOrder(L),pos={};ord.forEach((id,i)=>pos[id]=i+1);const out=ord.filter(id=>!c.seeds.includes(id)).slice(0,6);
  const row=(id,sd)=>`<div class="lrow"><span class="l">${badge(T(id),'sm')} ${pos[id]<=25?'#'+pos[id]+' ':''}${esc(T(id).city)}</span><small class="note">${sd?'Seed '+sd+' · ':''}${recStr(T(id))}</small></div>`;
  return `<div class="inout"><div class="col"><div class="eyebrow" style="color:var(--ok)">In (projected)</div>${c.seeds.map((id,i)=>row(id,i+1)).join('')}</div><div class="col"><div class="eyebrow" style="color:var(--warn)">First teams out</div>${out.map(id=>row(id)).join('')}</div></div>`;
}
function hubPlayoff(){
  const u=T(LG.user);
  if(u.div==='FCS'&&!RANK_DIV&&LG.fcsp)return fcsBracket();
  if(typeof cmBracketHTML==='function'){const N=LG.cfp?LG.cfp.n||12:cmPoN(LG);if(N!==12)return cmBracketHTML(N)}   /* 04l: 4- or 16-team playoff */
  const c=LG.cfp||projectCFP(LG),s=c.seeds;if(!s||s.length<12)return '<div class="card"><p class="note">The bracket appears once the season has rankings.</p></div>';
  const champSet=new Set(LG.cfp?LG.teams.filter(t=>t.cc&&!isFCS(t)).map(t=>t.id):c.champs);
  const team=(id,sc,win,lose,seed)=>{if(id==null)return `<div class="bt tbd"><span class="sd"></span><span class="nm">TBD</span></div>`;const t=T(id);return `<div class="bt ${win?'w':''} ${lose?'l':''} ${id===LG.user?'me':''}" data-team="${id}" style="--c1:${t.c1}"><span class="sd">${seed||''}</span>${badge(t,'sm')}<span class="nm">${esc(t.city)}${champSet.has(id)?'<i class="cc" title="Conference champion">★</i>':''}</span><b>${sc==null?'':sc}</b></div>`};
  const seedOf=id=>s.indexOf(id)+1||'';
  const game=(g,a,b,lab)=>{const done=g&&g.hs!=null,ha=g?g.h:a,hb=g?g.a:b;const sa=done?(ha===g.h?g.hs:g.as):null,sb=done?(hb===g.h?g.hs:g.as):null;const wa=done&&sa>sb,wb=done&&sb>sa;
    return `<div class="bmatch">${lab?`<div class="blab">${esc(lab)}</div>`:''}${team(ha,sa,wa,done&&!wa,seedOf(ha))}${team(hb,sb,wb,done&&!wb,seedOf(hb))}</div>`};
  const W=g=>g&&g.hs!=null?winner(g):null;
  /* bracket order top to bottom: QF0 (1 vs 8/9), QF3 (4 vs 5/12), QF1 (2 vs 7/10), QF2 (3 vs 6/11) */
  /* first round on the higher seed's campus: its stadium (the imported name when there is one) */
  const at=id=>{const t=id!=null?T(id):null;return t&&t.stadium?' · '+t.stadium:' · on campus'};
  const r1=[3,0,2,1].map(k=>c.r1[k]?game(c.r1[k],null,null,`#${5+k} vs #${12-k}`+at(c.r1[k].h)):game(null,s[4+k],s[11-k],`#${5+k} vs #${12-k}`+at(s[4+k])));
  const B=c.bw||cfpBowls(LG,s),bl=b=>b.n+(b.d?' · '+b.d:''),fl='National Championship'+(B.fin.s?' · '+B.fin.d+' · '+B.fin.s.split(', ').pop():'');
  const qf=[0,3,1,2].map(k=>c.qf[k]?game(c.qf[k],null,null,bl(B.qf[k])):game(null,s[k],W(c.r1[[3,2,1,0][k]]),bl(B.qf[k])));
  const sf=[0,1].map(k=>c.sf[k]?game(c.sf[k],null,null,bl(B.sf[k])):game(null,W(c.qf[k===0?0:1]),W(c.qf[k===0?3:2]),bl(B.sf[k])));
  const fin=c.final?game(c.final,null,null,fl):game(null,W(c.sf[0]),W(c.sf[1]),fl);
  const champ=LG.champ!=null&&LG.cfp?T(LG.champ):null;
  const bw=LG.weeks[LG.R+1]?LG.weeks[LG.R+1].games.filter(g=>g.bowl):[];
  return `<div class="card cfp"><div class="setrow"><div><div class="eyebrow">${c.projected?(c.src==='cfp'?'Projected · from this week’s CFP rankings':'Projected · from the AP Top 25 (CFP rankings start after Week '+cfpFrom(LG)+')'):LG.season+' College Football Playoff'}</div><div class="h2">College Football Playoff</div></div>${champ?`<div class="champ" style="--c1:${champ.c1}">${badge(champ,'lg')}<div><small>National champion</small><b>${esc(champ.city)}</b></div></div>`:''}</div>${typeof cfePlayoffBar==='function'?cfePlayoffBar():''}
    <div class="bracket2"><div class="bcol"><div class="bhead">First round</div><div class="bms">${r1.join('')}</div></div><div class="bcol"><div class="bhead">Quarterfinals</div><div class="bms">${qf.join('')}</div></div><div class="bcol"><div class="bhead">Semifinals</div><div class="bms">${sf.join('')}</div></div><div class="bcol fin"><div class="bhead">Championship</div><div class="bms">${fin}</div></div></div>
    <p class="note">Twelve teams picked from the final CFP rankings: ${p4Set(LG).size>=LG.confs.filter(x=>x.div==='FBS'&&!x.ind).length?'every conference champion gets an automatic bid':'each Power 4 champion and the highest-ranked Group of 5 champion get automatic bids, Notre Dame is in if ranked in the top 12,'} and the highest-ranked teams left fill the field (★ conference champion). Straight seeding by ranking: seeds 1–4 get byes and seeds 5–8 host first-round games on campus.${LG.kind==='ncaa'?' First round Dec 18–19; quarterfinals at the Fiesta, Peach, Rose and Cotton bowls; semifinals at the Orange and Sugar bowls; title game Jan. 25, 2027 at Allegiant Stadium, Las Vegas.':''}${typeof cfeNote==='function'?cfeNote():''} Swipe sideways to see the whole bracket.</p></div>
    ${c.projected?`<div class="card"><div class="h2">Bubble watch</div>${cfpBubble(LG,c)||'<p class="note">Bubble watch starts in November.</p>'}</div>`:''}
    ${bw.length?`<div class="card"><div class="h2">Bowl season · ${bw.length} games</div><div class="res-grid">${bw.map(g=>{const H=T(g.h),A=T(g.a),done=g.hs!=null;return `<div class="res-g"><div class="rt ${done&&g.as>g.hs?'w':''}" data-team="${A.id}">${badge(A,'sm')}<span>${esc(A.city)}</span><b>${done?g.as:''}</b></div><div class="rt ${done&&g.hs>g.as?'w':''}" data-team="${H.id}">${badge(H,'sm')}<span>${esc(H.city)}</span><b>${done?g.hs:''}</b></div><small class="note">${esc(g.tag+(g.date?' · '+g.date:''))}</small></div>`}).join('')}</div></div>`:''}
    ${LG.fcsp?fcsBracket():''}`;
}
function fcsBracket(){
  const c=LG.fcsp;if(!c)return '';const m=(g,lab)=>g?`<div class="bmatch">${lab?`<div class="blab">${esc(lab)}</div>`:''}${[g.a,g.h].map(id=>{const t=T(id),done=g.hs!=null,sc=done?(id===g.h?g.hs:g.as):'';const w=done&&winner(g)===id;return `<div class="bt ${w?'w':''} ${done&&!w?'l':''} ${id===LG.user?'me':''}" data-team="${id}" style="--c1:${t.c1}"><span class="sd">${c.seeds.indexOf(id)+1||''}</span>${badge(t,'sm')}<span class="nm">${esc(t.city)}</span><b>${sc}</b></div>`}).join('')}</div>`:'';
  const col=(lab,arr)=>`<div class="bcol"><div class="bhead">${lab}</div><div class="bms">${(arr||[]).filter(Boolean).map(g=>m(g)).join('')||'<div class="bmatch"><div class="bt tbd"><span class="nm">TBD</span></div></div>'}</div></div>`;
  return `<div class="card cfp"><div class="h2">FCS Playoffs</div><div class="bracket2 fcs">${col('First round',c.r1)}${col('Second round',c.r2)}${col('Quarterfinals',c.qf)}${col('Semifinals',c.sf)}<div class="bcol fin"><div class="bhead">Championship</div><div class="bms">${m(c.final,'FCS National Championship')}</div></div></div>${LG.champF!=null?`<p class="note">Champion: <b>${esc(T(LG.champF).city)}</b></p>`:''}</div>`;
}
function hubTeam(){
  const u=T(LG.user);const pos=ROSTER_FILTER==='All'?POS_ORDER:[ROSTER_FILTER];
  const inj=u.roster.filter(p=>p.inj>0);
  return `<div class="card"><div class="setrow"><div class="h2">Roster · ${u.roster.length}/${ROSTER_CAP} scholarships</div></div>
    <p class="note">Tap a player to upgrade him, move him up the depth chart, redshirt him or name him captain.${inj.length?` <b class="res-l">${inj.length} out this week.</b>`:''}</p>
    <div class="chips scrollx" id="rosChips">${['All',...POS_ORDER].map(p=>`<button class="chipbtn" data-v="${p}" aria-pressed="${ROSTER_FILTER===p}">${p}</button>`).join('')}</div>
    <div class="sr"><span class="sr-l">Auto-redshirt freshmen<small>Buried freshmen sit; four games or fewer keeps the year.</small></span><div class="seg tg" id="setARS"><button data-v="${LG.settings.autoRS!==false?0:1}" role="switch" aria-checked="${LG.settings.autoRS!==false}"><i></i><span class="vh">${LG.settings.autoRS!==false?'On':'Off'}</span></button></div></div></div>
  ${pos.map(ps=>`<div class="card"><div class="eyebrow">${POS_NAME[ps]} · ${STARTERS[ps]} starting</div><div>${depth(u,ps).map((p,i)=>`<button class="rrow" id="pl-${p.id}">${photoHTML(p,40,'',u)}<span class="meta"><b>${esc(fullName(p))} <small>${yrStr(p)}${i<STARTERS[ps]&&p.inj<=0&&!p.redshirt?' · Starter':''}${LG.captains.includes(p.id)?' · C':''}</small> ${p.inj>0?`<span class="tag hot">${esc(p.injWhy||'Injured')} · ${typeof injStatus==='function'&&injStatus(p)?injStatus(p)[0]:p.inj+' wk'}</span>`:p.ptr||p.dtd?'<span class="tag ok">Probable</span>':''}${p.redshirt?`<span class="tag blue">Redshirt · ${Math.min(4,p.ss.gp)}/4</span>`:''}${typeof inPortal==='function'&&inPortal(p)?'<span class="tag hot">In portal</span>':''}${p.lrn>0?`<span class="tag">Learning ${p.pos}</span>`:''}</b><span class="attrs">${PATTR[p.pos].map(k=>`<span>${attrShort(p.pos,k)} ${`<span class="ovr">${a99(p[k])}</span>`}</span>`).join('')}</span><span style="display:grid;grid-template-columns:auto 1fr auto 1fr;gap:6px;align-items:center;font-size:10.5px;color:var(--mute)"><span>COND</span>${meterHTML(p.cond)}<span>XP</span>${meterHTML(p.xp,'var(--los)')}</span></span>${ovrTag(p)}</button>`).join('')}</div></div>`).join('')}`;
}
function hubProgram(){
  const c=LG.coach,u=T(LG.user),f=LG.fac;
  const FAC={stadium:['Stadium','More coaching credits from home games, plus a bonus when fan approval is above 70%.'],training:['Training facility','+20% XP per level for every player.'],rehab:['Rehab center','Faster condition recovery each week and shorter injuries.']};
  const FOCUS={balanced:['Balanced','No special boost.'],passing:['Passing','Tighter QB accuracy and surer hands this week.'],running:['Running','Ball carriers break more tackles; the line blocks longer.'],conditioning:['Conditioning','Players tire 30% slower this week.'],film:['Film study','Your defense reads their offense better this week.']};
  return `<div class="grid2">
    ${careerCoachHTML()}
    <div class="card"><div class="eyebrow">Program pulse</div>
      <div class="kv"><span>Fan approval</span><b>${Math.round(LG.fan)}%</b></div>${meterHTML(LG.fan)}
      <div class="kv"><span>Locker room morale</span><b>${Math.round(LG.morale)}%</b></div>${meterHTML(LG.morale)}
      
      <div class="kv"><span>Captains</span><b>${LG.captains.map(id=>{const p=u.roster.find(x=>x.id===id);return p?esc(p.last):''}).filter(Boolean).join(', ')||'None'}</b></div></div></div>
  ${typeof rbWallHTML==='function'?rbWallHTML():''}
  ${careerBudgetHTML()}${careerTreeHTML()}
  <div class="card"><div class="h2">This week’s practice</div>
    <div class="seg" id="focusSeg">${Object.entries(FOCUS).map(([k,[l]])=>`<button data-v="${k}" aria-pressed="${LG.focus===k}">${l}</button>`).join('')}</div><p class="note">${FOCUS[LG.focus][1]}</p>
    <div class="setrow"><span class="eyebrow">Training regime</span><div class="seg" id="regSeg">${Object.entries(REGIMES).map(([k,r])=>`<button data-v="${k}" aria-pressed="${LG.regime===k}">${r.label}</button>`).join('')}</div></div>
    <p class="note">${LG.regime==='light'?'Less XP, but players stay fresher and get hurt less.':LG.regime==='hard'?'35% more XP, but players wear down faster and get hurt more.':'Standard XP, wear and injury risk.'}</p></div>
  <div class="card"><div class="h2">Facilities</div>${Object.entries(FAC).map(([k,[n,d]])=>`<div class="setrow"><div style="min-width:0;flex:1"><b>${n}</b><div class="pips">${[1,2,3,4,5].map(i=>`<i class="${i<=f[k]?'on':''}"></i>`).join('')}</div><p class="note">${d}</p></div>${f[k]<5?`<button class="btn sm" id="fac-${k}" ${LG.credits<f[k]*6?'disabled':''}>Upgrade · ${f[k]*6} CC</button>`:'<span class="tag gold">Maxed</span>'}</div>`).join('')}</div>
  ${careerStaffHTML()}
    ${uniCardHTML(u)}${trophyCase()}`;
}
function hubStats(){
  const u=T(LG.user),ts=LG.ts,g=Math.max(1,ts.g);
  const lead=(lab,k,fmt)=>{const p=u.roster.slice().sort((a,b)=>b.ss[k]-a.ss[k])[0];return p&&p.ss[k]>0?`<div class="lrow"><span class="l"><span class="num">${p.pos}</span>${photoHTML(p,28,'xs',u)}<span>${lab}: <b>${esc(fullName(p))}</b></span></span><span>${fmt(p)}</span></div>`:''};
  return `${nationalLeaders()}${typeof mockHTML==='function'?mockHTML():''}<div class="card"><div class="h2">${LG.season} team stats</div><div class="kpis">
    <div><em>Points / game</em><b>${(ts.pf/g).toFixed(1)}</b></div><div><em>Allowed / game</em><b>${(ts.pa/g).toFixed(1)}</b></div><div><em>Pass yds / game</em><b>${Math.round(ts.py/g)}</b></div><div><em>Rush yds / game</em><b>${Math.round(ts.ry/g)}</b></div>
    <div><em>3rd down</em><b>${ts.thirdA?pct(ts.thirdC/ts.thirdA):'—'}</b></div><div><em>Red zone TD</em><b>${ts.rzA?pct(ts.rzTD/ts.rzA):'—'}</b></div><div><em>Turnovers</em><b>${ts.to}</b></div><div><em>Penalties</em><b>${ts.pen}</b></div></div>
    <p class="note">Third-down, red-zone and penalty numbers count games you play yourself.</p></div>
  <div class="grid2"><div class="card"><div class="h2">Team leaders</div><div class="list">
    ${lead('Passing','py',p=>`${p.ss.py} yds · ${p.ss.ptd} TD`)}${lead('Rushing','ry',p=>`${p.ss.ry} yds · ${p.ss.rtd} TD`)}${lead('Receiving','recy',p=>`${p.ss.recy} yds · ${p.ss.rectd} TD`)}${lead('Tackles','tkl',p=>p.ss.tkl)}${lead('Sacks','sck',p=>p.ss.sck)}${lead('Interceptions','dint',p=>p.ss.dint)}</div></div>
  ${typeof rbWatchHTML==='function'?rbWatchHTML():recordBookHTML()}</div>
  ${LG.awards.length?`<div class="card"><div class="h2">Awards</div><div class="list">${LG.awards.map((a,i)=>{const mine=[...(a.tro||[]).filter(x=>x.team===LG.user).map(x=>x.name+' ('+x.n+')'),...a.allAm.filter(x=>x.team===LG.user).map(x=>x.name+' (All-American)'),...(a.aa2||[]).filter(x=>x.team===LG.user).map(x=>x.name+' (All-American, 2nd team)'),...a.allConf.filter(x=>x.team===LG.user).map(x=>x.name+' (All-Conference)'),...a.frosh.filter(x=>x.team===LG.user).map(x=>x.name+' (Freshman All-American)')];return `<div class="lrow"><span><b>${a.season}</b> · Heisman: ${a.heisman?esc(a.heisman.name)+' ('+esc(T(a.heisman.team).city)+')':'—'} · Coach of the Year: ${esc(T(a.coy).city)}${mine.length?`<br><small class="note">Your honorees: ${esc(mine.join(', '))}</small>`:''}</span><button class="btn sm ghost" id="awView-${i}">View</button></div>`}).join('')}</div></div>`:''}
  ${typeof hubHistory==='function'?'':`<div class="grid2">${hofHTML()}${timelineHTML()}</div>`}`;
}
let LEAGUE_CONF=null;
function hubLeague(){
  const u=T(LG.user);const c=LEAGUE_CONF!=null&&LG.confs[LEAGUE_CONF]?LEAGUE_CONF:u.conf;
  const groups=['FBS','FCS'].map(d=>{const cs=LG.confs.map((x,i)=>[x,i]).filter(([x])=>x.div===d);return cs.length?`<optgroup label="${d}">${cs.map(([x,i])=>`<option value="${i}" ${i===c?'selected':''}>${esc(x.name)} (${LG.teams.filter(t=>t.conf===i).length})</option>`).join('')}</optgroup>`:''}).join('');
  return `<div class="card"><div class="h2">League</div><p class="note">${LG.teams.length} programs in ${LG.confs.length} conferences.</p>
    <div class="field-row"><label for="leagueConf">Conference</label><select id="leagueConf">${groups}</select></div></div>
  <div class="card"><div class="eyebrow">${esc(confName(c))}${LG.confs[c].ind?'':' standings'}</div><div class="tw"><table><thead><tr><th>Team</th><th class="n">Conf</th><th class="n">All</th><th class="n">OVR</th><th></th></tr></thead><tbody>${confStandings(LG,c).map(t=>`<tr class="${t.id===LG.user?'me':''}"><td class="tn">${tcell(t,rankTag(t.id)+teamName(t))}</td><td class="n">${LG.confs[c].ind?'—':t.rec.cw+'–'+t.rec.cl}</td><td class="n">${recStr(t)}</td><td class="n">${tOvr99(teamOvr(t))}</td><td class="n"><button class="linkbtn" id="edit-${t.id}">Edit</button></td></tr>`).join('')}</tbody></table></div></div>
  <div class="card"><div class="h2">Team pack</div><p class="note">Rename and recolor the whole league at once. Export the list, edit it, import it back.</p>
    <div class="btns"><button class="btn ghost" id="packExport">Export team pack</button><button class="btn ghost" id="packImport">Import team pack</button></div></div>
  <div class="card"><div class="h2">Create a school</div><p class="note">Design a program and swap it in for any CPU team. The schedule stays valid.</p>
    <div class="btns"><button class="btn ghost" id="newSchool">Create a school</button></div></div>`;
}
/* v7 settings registry: any module can add a setting or a button to the Settings tab without editing hubSettings.
   SETTINGS_EXTRA.push({card:'Realism',key:'penalties',label:'Penalties',opts:[['normal','Normal'],['low','Fewer'],['off','Off']],def:'normal'})
     → stored in LG.settings[key]; numbers and the strings '1'/'0' are converted back (opts values 1/0 become true/false when bool:true)
     range:[min,max,step] (instead of opts) draws a slider, stored as a number as it moves; fmt(v) labels its value
   SETTINGS_EXTRA.push({card:'Rosters & data',button:'Import rosters (JSON)',id:'impRosters',note:'optional help text',onClick:()=>openRosterImport(LG)})
   Entries render in the order pushed, in the Settings section their card maps to (SET_CARD); `when` hides an entry. */
const SETTINGS_EXTRA=[];
/* 3D picture quality (08v-quality applies it live) */
SETTINGS_EXTRA.push({card:'Graphics',key:'gq3d',label:'Quality',opts:[['auto','Auto'],['perf','Performance'],['bal','Balanced'],['ultra','Ultra']],def:'auto',when:()=>G2D!=='nogl',
  note:'Auto picks for this phone and steps down to stay smooth. Ultra: full Retina resolution, sharper shadows, bloom and ambient occlusion.',after:()=>{if(typeof g3qSet==='function')g3qSet()}});
function bindSettingsExtra(seg){
  for(const e of SETTINGS_EXTRA){
    if(e.button){on('sx-'+e.id,()=>{try{e.onClick()}catch(err){console.error(err);toast('Something went wrong')}});continue}
    if(e.html){if(e.bind)try{e.bind()}catch(err){console.error(err)}continue}   /* a block of its own (06d: the controller map) */
    if(e.range){const r=document.getElementById('sx-'+e.key);if(r){r.oninput=()=>{const v=+r.value;LG.settings[e.key]=v;r.nextElementSibling.textContent=e.fmt?e.fmt(v):v;if(e.after)e.after(v)};r.onchange=()=>saveNow()}continue}
    seg('sx-'+e.key,v=>{const o=e.opts.find(([x])=>String(x)===v);let val=o?o[0]:v;if(e.bool)val=String(val)==='1';LG.settings[e.key]=val;if(e.after)e.after(val)});
  }
}
/* Settings: eight sections, most-used first; the rest of each section folds under "More".
   Registry entries (SETTINGS_EXTRA) land in the section their card maps to; unknown cards get their own section before About. */
const SET_OPEN=new Set();
const SET_CARD={'Look':'look','Broadcast':'bc','Controls & camera':'ctl','Gameplay':'play','Realism':'play','Recruiting':'play','Graphics':'gfx','Fight songs':'fs','Rosters & data':'data'};
/* Settings › Look (#lookCard): the menu style for this device (01c UI); other looks join through SETTINGS_EXTRA card:'Look' */
const UI_STYLES=[['team','Team colors','Menus in your school’s colors'],['broadcast','Broadcast','The TV graphics package']];
function lookCardHTML(regs){const cur=UI.style(),P=uiPalette(T(LG.user).c1,T(LG.user).c2);
  const sw=v=>v==='team'?`<span class="lk-sw" aria-hidden="true"><i style="background:${P.band}"></i><i style="background:${P.pri}"></i><i style="background:${P.acc}"></i><i style="background:${P.bg1}"></i></span>`:`<span class="lk-sw bc" aria-hidden="true"><i style="background:#2A2C33"></i><i style="background:${T(LG.user).c1}"></i><i style="background:#F2C230"></i><i style="background:#16181D"></i></span>`;
  return `<section class="card set" id="lookCard"><div class="h2">Look</div>
    <div class="sr stack"><span class="sr-l">Menu style<small>Applies on this device, to every dynasty.</small></span>
      <div class="lk-pick" id="setUI" role="radiogroup" aria-label="Menu style">${UI_STYLES.map(([v,l,d])=>`<button role="radio" data-v="${v}" aria-checked="${cur===v}">${sw(v)}<span class="lk-t"><b>${l}</b><small>${d}</small></span></button>`).join('')}</div></div>
    ${regs||''}</section>`}
const SET_MORE=new Set(['penalties','recAuto','officials','showLogos','expRoster','rmPack']);
const SET_NOTE={playStyle:'Coach mode: you call the plays and the AI runs them. Key moments: drives are simmed and you take over when it counts.',
  penalties:'',recAuto:'Your staff spends the weekly recruiting hours for you.',gfxQ:'Battery saver keeps the crowd still and skips stadium extras.',
  impRosters:'Real rosters, custom players and logos from a .json file.',showPhotos:'Headshots load when you’re online. Nothing is stored.',
  rmPack:'New dynasties go back to generated rosters. This one keeps its players.',realStadiums:'',expRoster:''};
function hubSettings(){
  const s=LG.settings;
  const seg=(id,opts,val)=>`<div class="seg${opts.length>3?' many':''}" id="${id}">${opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${v==val}">${l}</button>`).join('')}</div>`;
  /* an On/Off switch is one button whose data-v is the value a tap sets */
  const tg=(id,onv,next)=>`<div class="seg tg" id="${id}"><button data-v="${next!=null?next:onv?0:1}" role="switch" aria-checked="${!!onv}"><i></i><span class="vh">${onv?'On':'Off'}</span></button></div>`;
  const row=(label,ctl,note)=>`<div class="sr"><span class="sr-l">${label}${note?`<small>${note}</small>`:''}</span>${ctl}</div>`;
  const reg={},other=[];
  for(const e of SETTINGS_EXTRA){if(e.when&&!e.when())continue;const sec=SET_CARD[e.card]||e.card;if(!SET_CARD[e.card]&&!other.includes(e.card))other.push(e.card);(reg[sec]=reg[sec]||{main:[],more:[]})[SET_MORE.has(e.key||e.id)?'more':'main'].push(e)}
  const regRow=e=>{const k=e.key||e.id,note=k in SET_NOTE?SET_NOTE[k]:e.note||'';
    if(e.html)return e.html();
    if(e.button)return row(esc(e.label||e.button),`<button class="btn sm ghost" id="sx-${e.id}">${esc(e.button)}</button>`,note);
    const v=s[e.key]==null?e.def:s[e.key];
    if(e.bool)return row(esc(e.label),tg('sx-'+e.key,!!v),note);
    if(e.range)return row(esc(e.label),`<span class="sx-rng"><input type="range" id="sx-${e.key}" min="${e.range[0]}" max="${e.range[1]}" step="${e.range[2]}" value="${v}" aria-label="${esc(e.label)}"><output>${e.fmt?e.fmt(v):v}</output></span>`,note);
    return row(esc(e.label),seg('sx-'+e.key,e.opts,v),note)};
  const regs=(k,w)=>((reg[k]||{})[w]||[]).map(regRow).join('');
  const sec=(k,title,main,more)=>`<section class="card set" id="set-${k}"><div class="h2">${title}</div>${main}${more?`<details class="more" data-k="${k}"${SET_OPEN.has(k)?' open':''}><summary>More</summary><div class="more-b">${more}</div></details>`:''}</section>`;
  const sl=[['acc','Your QB accuracy'],['run','Your run blocking'],['cov','CPU pass coverage'],['tkl','CPU tackling'],['inj','Injury frequency']].map(([k,l])=>row(l,seg('sl-'+k,[[.8,'Low'],[1,'Normal'],[1.25,'High']],(s.sl&&s.sl[k])||1))).join('');
  return `<div class="set-wrap">`
  +lookCardHTML(regs('look','main')+regs('look','more'))
  +sec('play','Gameplay',
     row('Difficulty',seg('setD',[[0,'Rookie'],[1,'Varsity'],[2,'All-American'],[3,'Heisman']],s.diff))
    +row('Quarter length',seg('setQ',[[120,'2 min'],[180,'3 min'],[300,'5 min']],s.qlen))
    +regs('play','main')
    +row('Opponent drives',seg('setDef',[['ask','Ask each time'],['play','Play defense'],['sim','Sim them']],s.defMode||'ask')),
     row('Play clock',seg('setPC',[[25,'25 s'],[40,'40 s'],[90,'Relaxed']],s.pclock||25))
    +row('Call the coin toss',tg('setCoin',s.coin!==false))
    +row('In-game injuries',tg('setInj',s.injuries!==false))
    +regs('play','more')
    +`<div class="sr-h">Sliders</div>`+sl)
  +sec('ctl','Controls & camera',
     regs('ctl','main')+row('Camera zoom',seg('setZ',[['auto','Auto'],[.85,'Wide'],[1,'Normal'],[1.15,'Close']],typeof s.zoom==='number'?s.zoom:'auto'),`Auto fits ${esc(devLabel())}.`)
    +row('Default defender',seg('setDP',[['LB0','Linebacker'],['S0','Safety'],['CB0','Corner'],['DL1','D-line']],s.defPlayer||'LB0'))
    +row('Haptics',seg('setHap',[['off','Off'],['light','Light'],['full','Full']],s.haptics===false||s.haptics==='off'?'off':s.haptics==='light'?'light':'full')),
     row('Joystick ring',tg('setStk',s.stickUI!==false))
    +row('Route lines',tg('setRt',s.routes!==false))
    +row('Celebration button',tg('setCel',s.celebrate!==false))
    +row('Camera shake',tg('setShk',s.shake!==false))+regs('ctl','more'))
  +sec('gfx','Graphics & sound',
     (G2D==='nogl'?`<p class="note">3D broadcast needs WebGL 2, so this device shows the 2D view.</p>`:'')
    +row('Sound',tg('setM',!s.muted,s.muted?0:1))
    +regs('gfx','main')
    +row('Crowd',seg('setCr',[['low','Sparse'],['normal','Normal'],['high','Rowdy']],s.crowd||'normal'))
    +regs('fs','main')+regs('fs','more'),
     row('Menu tap sounds',tg('setTap',s.uiSounds!==false))
    +row('Student section',seg('setSt',[['auto','Auto'],['white','White-out'],['black','Blackout'],['stripe','Stripe-out'],['neon','Neon'],['none','None']],s.studentTheme||'auto'))
    +row('Cheerleaders, mascot and chains',tg('setSide',s.sideline!==false))
    +row('Fireworks',tg('setPy',s.pyro!==false))
    +row('Signature turf colors',tg('setTurf',s.specialTurf!==false))
    +row('Stars under elite players',tg('setStar',s.stars!==false))
    +regs('gfx','more')
    +`<div class="sr-h">Stadium sounds</div><p class="note">Pick a sound for each moment, or upload a clip (MP3, M4A or WAV, up to 600 KB).</p>`
    +AUD_EVENTS.map(([k,l])=>`<div class="sr stack"><span class="sr-l">${l}</span><span class="aud"><select id="aud-${k}" aria-label="${esc(l)} sound">${AUD_SOUNDS.map(([v,n])=>`<option value="${v}" ${((s.audioMap||{})[k]||'default')===v?'selected':''}>${n}</option>`).join('')}</select><label class="btn sm ghost">Upload<input type="file" accept="audio/*" id="audf-${k}" hidden></label></span></div>`).join(''))
  +sec('bc','Broadcast',
     row('Pregame show',tg('setPre',s.pregame!==false))
    +row('Uniform reveal',tg('setURev',s.uniReveal!==false))
    +row('Halftime show',tg('setHalf',s.halftime!==false))
    +row('Broadcast graphics',tg('setGfx',s.gfx!==false))
    +row('Replays',seg('setRp',[['ask','Button'],['auto','Automatic'],['off','Off']],s.replay||'ask'))+regs('bc','main'),
     row('Scorebug',seg('setPkg',[['auto','Auto'],...NET_IDS.map(k=>[k,esc(NETS[k].name)])],netForced()||'auto'),'Auto: each game wears the package of the network that carries it')
    +row('Win probability',seg('setWP',[['key','Key moments'],['always','Always'],[0,'Off']],s.wp===false?0:s.wp==='always'?'always':'key'))
    +row('Score ticker',tg('setTk',s.ticker!==false))
    +row('Player cards',tg('setLow',s.lower!==false))
    +row('Decibel meter',tg('setDB',s.db!==false))
    +row('Score bug in landscape',seg('setBug',[['bottom','Bottom'],['top','Top']],s.bugPos==='top'?'top':'bottom'))
    +row('Score bug size',seg('setBS',[['s','Small'],['m','Medium'],['l','Large']],s.bugSize||'m'))
    +row('Score bug opacity',seg('setBA',[[1,'Solid'],[.8,'80%'],[.6,'60%']],s.hudAlpha!=null?s.hudAlpha:1)))
  +sec('data','Rosters &amp; data',
     regs('data','main')
    +row('Your school',`<button class="btn sm ghost" id="edit-${LG.user}">Edit name and colors</button>`),
     regs('data','more'))
  +sec('saves','Saves &amp; backups',
     `<div class="field-row"><label for="dynRename">Dynasty name</label><input type="text" id="dynRename" maxlength="28" value="${esc(LG.name)}"></div>
      <p class="note">Slot ${SLOT}. Saves after every snap and every change.</p>
      <div class="btns"><button class="btn ghost" id="backupFiles">Back up to Files</button><button class="btn ghost" id="toSlots">Switch dynasty</button></div>`,
     `<div class="btns"><button class="btn ghost sm" id="restoreFile2">Restore from file</button><button class="btn ghost sm" id="exportSave">Copy save code</button></div>`)
  +sec('a11y','Accessibility',
     row('Larger text',tg('setBig',!!s.bigText))
    +row('Color-blind friendly colors',tg('setCB',!!s.cb)),'')
  +other.map(c=>sec('x-'+c.replace(/\W+/g,''),esc(c),regs(c,'main'),regs(c,'more'))).join('')
  +sec('about','About',
     `<div class="kv"><span>Version</span><b>7.7</b></div><div class="btns"><button class="btn ghost sm" id="setHelp">How to play</button><button class="btn ghost sm" id="setNew">What’s new</button></div>
      <p class="note">An original game. School badges use abbreviations, not official logos. Barlow Semi Condensed, Libre Franklin and League Gothic fonts under the SIL Open Font License. 3D by three.js (MIT License).</p>`,'')
  +`</div>`;
}
/* How to play: one card per part of the game, a line per idea */
function hubHelp(){
  const sec=(t,rows)=>`<section class="card help"><div class="h2">${t}</div><ul class="help-l">${rows.map(r=>`<li>${r}</li>`).join('')}</ul></section>`;
  return `<div class="grid2">`
  +sec('Calling plays',[`Pick from ${PLAYBOOK.length} plays by category or formation, or take a Coach’s pick.`,'Tap <b>Snap</b>. <b>Adjust</b> holds your audibles (four per personnel group), motion (jet, orbit, across, return), shifts, protections and hot routes; tap a receiver for his hot route or motion. <b>Kill call</b> on the sheet takes two plays, one tap at the line.'])
  +sec('Passing',['Drag back from anywhere and let go to throw. The circle shows how accurate it will be.','A second finger or <b>Bullet</b> throws a fast, low ball. <b>Run</b> scrambles.'])
  +sec('Running',['Touch anywhere and drag: it’s a floating joystick.','<b>Juke</b>, <b>Spin</b>, <b>Truck</b>, <b>Hurdle</b> and <b>Dive</b>. Jukes keep your speed; a quick flick jukes or dives too.'])
  +sec('Defense',['Pick a coverage, then drag to move your player (gold ring). Tap any defender before the snap to take him.','<b>Tackle</b> dives at the ball carrier or plays the ball in the air. <b>Switch</b> jumps to the defender nearest the ball.'])
  +sec('Kicking and the clock',['Tap once to set direction, again to set power.','College clock: it runs after tackles in bounds and stops on incompletions, scores and changes of possession. Call <b>Timeout</b> before the snap.'])
  +sec('Controllers',['Pair a PlayStation, Xbox or MFi controller in iPhone Settings › Bluetooth. The full map is in Settings › Controller (PlayStation names here).',
    'At the line: <b>✕</b> snaps, <b>□</b> audibles, <b>△</b> hot routes and <b>○</b> motion (then the receiver’s button), <b>R1</b> protection, <b>L1</b> hard count, <b>R2</b> kill call, d-pad <b>↑</b> Adjust, touchpad timeout.',
    'Passing: a button floats over each receiver. Press it for a touch pass, hold it for a bullet; <b>L1</b> + button lobs, <b>L2</b> + button throws low. <b>R2</b> scrambles, <b>R3</b> throws it away.',
    'Running: <b>R2</b> sprints, the right stick jukes (↔), trucks (↑) or spins (half turn); <b>○</b> spin, <b>△</b> hurdle, <b>□</b> dive or QB slide, <b>R1</b> stiff arm, <b>L1</b> protects the ball.',
    'Defense: <b>○</b> switches, <b>✕</b> tackles, <b>□</b> dives or swats, <b>△</b> plays the ball, <b>R1</b> strips, flick the right stick up for a hit stick. At the line <b>□</b> calls, <b>△</b> Adjust, <b>R1</b>/<b>L1</b> shift the line and backers.',
    'Menus: the d-pad or stick moves, <b>✕</b> selects, <b>○</b> backs out, <b>L1</b>/<b>R1</b> switch tabs, <b>L2</b>/<b>R2</b> page. <b>Options</b> pauses. Touch the screen any time and the touch controls come back.'])
  +`</div>`;
}
function bindHub(){
  if(TAB==='program'){bindCareer();bindUniCard()}
  if(['program','history','records','hof','stats'].includes(TAB)&&typeof rbBind==='function')rbBind();   /* 04k */
  if(TAB==='medical')bindMedical();if(TAB==='dev')bindDev();   /* 04i */
  if((TAB==='playbook'||TAB==='practice')&&typeof pbBind==='function')pbBind();   /* 10e */
  if(TAB==='commish'&&typeof cmBind==='function')cmBind();   /* 04l */
  if(TAB==='rankings'&&RANK_MODE==='cfp'&&typeof cfpBind==='function')cfpBind();
  if(TAB==='playoff'&&typeof cfeBindBar==='function'){cfeBindBar();cfeFitBrackets($('#hubBody'))}   /* 04m: Edit field on the bracket; long names shrink to fit */
  if(TAB==='home'&&!LG.rtg){bindDecision();bindTour();if(typeof cfpHomeBind==='function')cfpHomeBind();on('homeNews',()=>{showHub('feed');$('#hubScroll').scrollTop=0})}
  document.querySelectorAll('details.more').forEach(d=>d.ontoggle=()=>{d.open?SET_OPEN.add(d.dataset.k):SET_OPEN.delete(d.dataset.k)});
  on('setHelp',()=>{showHub('help');$('#hubScroll').scrollTop=0});on('setNew',openWhatsNew);
  on('newSchool',()=>openSchoolBuilder({mode:'create',L:LG,done:rerender}));
  on('playGame',()=>{ac();openPregame(userGameThisWeek())});
  on('simGame',()=>{simUserGame(userGameThisWeek())});
  on('resumeGame',()=>{ac();resumeGame()});
  on('abandonGame',()=>{resumeGame(true)});
  on('advWeek',()=>{finishWeek(LG);saveNow();showHub('home')});
  document.querySelectorAll('#rankDiv button').forEach(b=>b.onclick=()=>{RANK_DIV=b.dataset.v;rerender()});
  document.querySelectorAll('#rankMode button').forEach(b=>b.onclick=()=>{RANK_MODE=b.dataset.v;rerender()});document.querySelectorAll('#resWeeks button').forEach(b=>b.onclick=()=>{RES_WEEK=+b.dataset.v;rerender()});document.querySelectorAll('#resFilter button').forEach(b=>b.onclick=()=>{RES_FILTER=b.dataset.v;rerender()});
  const lc=$('#leagueConf');if(lc)lc.onchange=()=>{LEAGUE_CONF=+lc.value;rerender()};
  document.querySelectorAll('#rosChips button').forEach(b=>b.onclick=()=>{ROSTER_FILTER=b.dataset.v;rerender()});
  document.querySelectorAll('[id^="pl-"]').forEach(b=>b.onclick=()=>openPlayer(+b.id.slice(3)));
  document.querySelectorAll('[id^="edit-"]').forEach(b=>b.onclick=()=>openEditor(+b.id.slice(5),()=>{saveNow();rerender()}));
  const seg=(id,f)=>{const e=document.getElementById(id);if(!e)return;e.querySelectorAll('button').forEach(b=>b.onclick=()=>{f(b.dataset.v);saveNow();rerender()})};
  seg('setQ',v=>LG.settings.qlen=+v);seg('setD',v=>LG.settings.diff=+v);seg('setM',v=>{LG.settings.muted=v==='1';muted=LG.settings.muted});
  const S2=(id,k,f)=>seg(id,v=>{LG.settings[k]=f?f(v):v});const B=v=>v==='1';
  S2('setDef','defMode');S2('setDP','defPlayer');S2('setPC','pclock',v=>+v);S2('setZ','zoom',v=>v==='auto'?'auto':+v);S2('setCel','celebrate',B);S2('setPre','pregame',B);S2('setURev','uniReveal',B);S2('setHalf','halftime',B);S2('setTk','ticker',B);S2('setPkg','pkg');S2('setGfx','gfx',B);S2('setCoin','coin',B);S2('setInj','injuries',B);S2('setHap','haptics',v=>v==='off'?false:v==='light'?'light':'full');S2('setTap','uiSounds',B);S2('setBig','bigText',B);S2('setCB','cb',B);
  for(const k of ['acc','run','cov','tkl','inj'])seg('sl-'+k,v=>{LG.settings.sl=LG.settings.sl||{};LG.settings.sl[k]=+v});S2('setRp','replay');S2('setLow','lower',B);S2('setWP','wp',v=>v==='0'?false:v);S2('setDB','db',B);S2('setBug','bugPos');S2('setBS','bugSize');S2('setBA','hudAlpha',v=>+v);S2('setCr','crowd');S2('setSt','studentTheme');S2('setSide','sideline',B);S2('setPy','pyro',B);S2('setStar','stars',B);S2('setRt','routes',B);S2('setStk','stickUI',B);S2('setTurf','specialTurf',B);S2('setShk','shake',B);
  for(const [k] of (typeof AUD_EVENTS!=='undefined'?AUD_EVENTS:[])){const sel=document.getElementById('aud-'+k);if(sel)sel.onchange=()=>{LG.settings.audioMap=LG.settings.audioMap||{};LG.settings.audioMap[k]=sel.value;saveNow();ac();BC.sound(k)};
    const f=document.getElementById('audf-'+k);if(f)f.onchange=()=>{const file=f.files[0];if(!file)return;if(file.size>600000){toast('That clip is too big (600 KB max)');return}const rd=new FileReader();rd.onload=()=>{try{KV.set('gl.aud.'+k,rd.result);LG.settings.audioMap=LG.settings.audioMap||{};LG.settings.audioMap[k]='custom';saveNow();toast('Sound saved');rerender()}catch(e){toast('Could not store that clip')}};rd.readAsDataURL(file)}}
  bindSettingsExtra(seg);
  document.querySelectorAll('#setUI button').forEach(b=>b.onclick=()=>{UI.set(b.dataset.v);rerender()});   /* Look › Menu style (01c, device-wide) */
  seg('focusSeg',v=>LG.focus=v);seg('regSeg',v=>LG.regime=v);seg('setARS',v=>LG.settings.autoRS=v==='1');
  document.querySelectorAll('[id^="awView-"]').forEach(b=>b.onclick=()=>openAwards(+b.id.slice(7)));
  for(const k of ['stadium','training','rehab'])on('fac-'+k,()=>{const c=LG.fac[k]*6;if(LG.credits>=c&&LG.fac[k]<5){LG.credits-=c;LG.fac[k]++;saveNow();rerender();toast('Upgraded')}});
  for(const k of ['oc','dc'])LG.pool[k].forEach((s,i)=>on(`hire-${k}-${i}`,()=>{if(LG.credits<staffCost(s))return;LG.credits-=staffCost(s);const old=LG.staff[k];LG.staff[k]=s;LG.pool[k][i]=old;saveNow();rerender();toast(`${s.name} hired`)}));
  const dr=$('#dynRename');if(dr)dr.onchange=()=>{LG.name=dr.value.trim()||LG.name;saveNow()};
  on('exportSave',()=>{const code=Saves.exportCode(LG);openModal(`<div class="eyebrow">Save code</div><div class="h2">Copy your save code</div><p class="note">Paste it on the title screen (Restore › Code) to bring this dynasty back, on any device.</p><textarea id="codeOut" readonly>${esc(code)}</textarea><div class="btns"><button class="btn light" id="codeCopy">Copy</button><button class="btn ghost" id="codeX">Done</button></div>`);
    on('codeX',closeModal);on('codeCopy',()=>{const ta=$('#codeOut');navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(ta.value).then(()=>toast('Copied'),()=>{ta.select();toast('Select all and copy')}):(ta.select(),toast('Select all and copy'))})});
  on('toSlots',()=>{saveNow(true);showSlots()});
  on('backupFiles',()=>openBackupFiles());
  on('restoreFile2',()=>{saveNow(true);openRestoreFile(()=>showSlots())});
  on('packExport',()=>{const pack={conferences:LG.confs.map(c=>c.name),teams:LG.teams.map(t=>({school:t.city,mascot:t.name,abbr:t.abbr,primary:t.c1,secondary:t.c2,prestige:t.prestige,stadium:t.stadium}))};openModal(`<div class="eyebrow">Team pack</div><div class="h2">Export</div><textarea readonly id="packOut">${esc(JSON.stringify(pack,null,1))}</textarea><div class="btns"><button class="btn light" id="packCopy">Copy</button><button class="btn ghost" id="packX">Done</button></div>`);on('packX',closeModal);on('packCopy',()=>{const ta=$('#packOut');ta.select();try{navigator.clipboard.writeText(ta.value).then(()=>toast('Copied'),()=>{})}catch(e){}})});
  on('packImport',()=>openPackImport(LG,()=>{saveNow();showHub();toast('Team pack applied')}));
  // offseason controls
  bindOffseason();if(typeof bindRecruit==='function')bindRecruit();
  if(LG.rtg&&typeof rtgBind==='function')rtgBind();
}

/* ---------- modals ---------- */
function openPlayer(id){
  if(LG.rtg&&typeof rtgOpenPlayer==='function')return rtgOpenPlayer(id);   /* read-only in Road to Glory */
  const u=T(LG.user),p=u.roster.find(x=>x.id===id);if(!p)return;
  const render=()=>{
    const s=p.ss,isCap=LG.captains.includes(p.id),startIdx=depth(u,p.pos).indexOf(p);
    openModal(`<div class="pl-hd">${photoHTML(p,84,'',u,true)}<div><div class="eyebrow">${POS_NAME[p.pos]} · #${p.num} · ${yrStr(p)} · ${esc(p.home)}</div><div class="h2" style="font-size:26px">${esc(fullName(p))}</div></div></div>
    <div class="setrow"><span>Overall ${ovrTag(p)}</span>${p.inj>0?`<span class="tag hot">${esc(p.injWhy)} · out ${p.inj} wk</span>`:''}</div>
    ${PATTR[p.pos].map(k=>{const c=Math.ceil(p[k])+1;return `<div class="setrow"><span>${attrName(p.pos,k)} ${`<span class="ovr">${a99(p[k])}</span>`}</span>${p[k]<4.95?`<button class="btn sm" id="up-${k}" ${LG.credits<c?'disabled':''}>+${a99(Math.min(5,p[k]+.5))-a99(p[k])} · ${c} CC</button>`:'<span class="tag gold">Max</span>'}</div>`}).join('')}
    <div class="kv"><span>Condition</span><b>${Math.round(p.cond)}%</b></div>${meterHTML(p.cond)}<div class="kv"><span>XP to next upgrade</span><b>${Math.round(p.xp)}/100</b></div>${meterHTML(p.xp,'var(--los)')}
    <div class="kv"><span>Season</span><b>${esc(statLine(p))}</b></div>
    <div class="btns">${startIdx>0?`<button class="btn sm ghost" id="mkStart">Move to top of depth chart</button>`:''}
      ${p.yr<4&&!p.rs&&s.gp<=4?`<button class="btn sm ghost" id="rsTog">${p.redshirt?'Remove redshirt':'Redshirt this season'}</button>`:''}
      <button class="btn sm ghost" id="capTog">${isCap?'Remove captain':'Name captain'}</button></div>
    ${typeof plPlayerExtra==='function'?plPlayerExtra(p):''}
    <p class="note">A redshirt keeps a year of eligibility if he plays four games or fewer. Captains steady the locker room after losses.</p>
    <button class="btn light wide" id="closeP">Done</button>`);
    PATTR[p.pos].forEach(k=>on('up-'+k,()=>{const c=Math.ceil(p[k])+1;if(LG.credits>=c&&p[k]<4.95){LG.credits-=c;p[k]=r1(p[k]+.5);invalidate();saveNow();render()}}));
    on('mkStart',()=>{u.dco=u.dco||{};const ids=depth(u,p.pos).map(x=>x.id).filter(x=>x!==p.id);u.dco[p.pos]=[p.id,...ids];saveNow();render()});
    on('rsTog',()=>{p.redshirt=!p.redshirt;saveNow();render()});
    on('capTog',()=>{if(isCap)LG.captains=LG.captains.filter(x=>x!==p.id);else{LG.captains.push(p.id);if(LG.captains.length>2)LG.captains.shift()}saveNow();render()});
    on('closeP',()=>{closeModal();rerender()});if(typeof plPlayerBind==='function')plPlayerBind(p,render);
  };
  render();
}
/* edit a school: name, mascot, abbreviation, stadium, colors, badge designer and stadium style (10c) */
function openEditor(id,done,L){openSchoolBuilder({mode:'edit',id,L:L||LG,done})}
function openPregame(g){
  if(!g)return;const u=T(LG.user),opp=T(g.h===LG.user?g.a:g.h),home=g.h===LG.user&&!g.neutral;
  const keys=[];const ol=unitOvr(u,['OL']),odl=unitOvr(opp,['DL']),wr=unitOvr(u,['WR']),ocb=unitOvr(opp,['CB']),olb=unitOvr(opp,['LB']);
  if(odl>ol+.3)keys.push('Their front four can get home. Get the ball out quickly and use bullet passes.');else keys.push('Your line should hold up. Let routes develop and look deep.');
  if(wr>ocb+.2)keys.push('Your receivers have the edge on their corners. Take shots downfield.');else keys.push('Their secondary is sticky. Lead receivers carefully and hit them in stride.');
  if(olb>3.6)keys.push('Their linebackers tackle well. Attack the edges and juke in space.');
  if(g.wx==='Rain')keys.push('Rain makes the ball slick: shorter throws, and protect it.');if(g.wx==='Wind')keys.push('The wind will push deep balls and kicks off line.');if(g.wx==='Snow')keys.push('Snow slows everyone down a step. Lean on the run.');
  const rv=typeof rivOf==='function'?rivOf(LG,g):null;
  if(rv)keys.unshift(rv.tr?`The ${rv.tr} is on the line.`:`It's the ${rv.n}: throw out the records.`);else if(g.rival)keys.push(`${u.trophy} is on the line.`);
  const ck=pgCoachKey(u,opp);if(ck)keys.splice(Math.min(2,keys.length),0,ck);   /* 04h: the other sideline's signature trait */
  const watch=[...starters(opp,'QB'),...starters(opp,'WR').slice(0,1),...starters(opp,'DL').slice(0,4).sort((a,b)=>ovr(b)-ovr(a)).slice(0,1)];
  openModal(`<div class="pg-head"><span class="eyebrow">Pregame show</span><span class="eyebrow">${esc(g.neutral?g.site||'Neutral site':home?u.stadium:opp.stadium)}</span>${!home&&!g.neutral?'<span class="tag hot">Hostile crowd</span>':''}</div>
    ${gameHero(g,LG.week)}
    <div class="grid2 pg-grid"><div class="card"><div class="eyebrow">Keys to the game</div><ol class="pg-keys">${keys.slice(0,3).map(k=>`<li>${esc(k)}</li>`).join('')}</ol></div>
    <div class="card"><div class="eyebrow">Players to watch · ${esc(opp.abbr)}</div><div class="list">${watch.map(p=>`<div class="lrow"><span class="l"><span class="num">${p.pos}</span><span>${esc(fullName(p))} <small class="note">#${p.num} · ${yrStr(p)}</small></span></span>${ovrTag(p)}</div>`).join('')}</div></div></div>
    ${pgCoachCard(u,opp)}
    ${uniPregameHTML(g)}
    <div class="btns cta"><button class="btn" id="kickoff">${ICO.play}Kick off</button><button class="btn ghost" id="pgX">Back</button></div>`,true);
  bindPregameUni(g);
  /* 08w: the stadium, athletes and shaders for this game build in the background while this sheet is up */
  if(typeof g3Prewarm==='function')g3Prewarm(g3GameS(g),()=>S.phase==='hub'||S.game===g&&g3StudioUp());
  on('pgX',closeModal);on('kickoff',()=>{closeModal();startUserGame(g)});
}
function simUserGame(g){
  const [hs,as]=g.pre?[g.pre.hs,g.pre.as]:simScore(g.h,g.a,g.neutral);delete g.pre;   /* a commissioner-set result (04l) */g.hs=hs;g.as=as;recordGame(LG,g);const home=g.h===LG.user;const us=home?hs:as,them=home?as:hs;
  const rep=processUserGame(LG,g,{us,them,won:us>them,simmed:true});
  finishWeek(LG);saveNow();showHub('home');toast(`${us>them?'Won':'Lost'} ${us}–${them} · +${rep.cc} CC`);
}

/* ---------- offseason ---------- */
function hubOffseason(){
  const o=LG.off,u=T(LG.user),h=LG.history[LG.history.length-1];
  const steps=['recap','departures','carousel','portal','recruit','signing','spring'];const names={recap:'Season recap',departures:'Departures & draft',carousel:'Coaching carousel',portal:'Winter portal',recruit:'Class review',signing:'Signing Day',spring:'Spring portal'};
  const prog=`<div class="chips">${steps.map(s=>`<span class="chipbtn" aria-pressed="${o.stage===s}">${names[s]}</span>`).join('')}</div>`;
  if(o.stage==='recap'){
    const a=LG.awards[0];const mine=k=>a[k].filter(x=>x.team===LG.user);
    return `${prog}<div class="card hero"><div class="eyebrow">${h.season} season recap</div><div class="h1">${h.w}–${h.l}</div>
      <div class="tags">${h.rank?`<span class="tag gold">Final rank #${h.rank}</span>`:''}${h.cc?'<span class="tag gold">Conference champions</span>':''}${h.madePO?`<span class="tag gold">Playoff · #${h.seed} seed</span>`:''}${h.bowl?`<span class="tag">${esc(h.bowl.name)} ${h.bowl.won?'win':'loss'}</span>`:''}${h.champ?'<span class="tag gold">National champions</span>':''}</div>
      <p class="note">CFP champion: ${esc(h.champName)}${h.champFName?'. FCS champion: '+esc(h.champFName):''}. Heisman Trophy: ${esc(h.heisman||'—')}${LG.fcsPoy?'. FCS Player of the Year: '+esc(LG.fcsPoy.name):''}.</p></div>
    <div class="grid2"><div class="card"><div class="eyebrow">Athletic director review</div><div class="kv"><span>Expectation</span><b>${o.target}+ wins</b></div><div class="kv"><span>Change in job security</span><b class="${o.delta>=0?'res-w':'res-l'}">${o.delta>=0?'+':''}${o.delta}</b></div>${meterHTML(LG.coach.security)}<p class="note">${LG.coach.security<=10?'The AD has seen enough. Expect to be let go.':LG.coach.security<30?'You are on the hot seat next season.':'Your job is safe.'}</p></div>
      <div class="card"><div class="eyebrow">Your award winners</div><div class="list">${[...mine('allAm').map(x=>[x,'All-American']),...mine('allConf').map(x=>[x,'All-Conference']),...mine('frosh').map(x=>[x,'Freshman All-American'])].map(([x,l])=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)}</span></span><span class="tag gold">${l}</span></div>`).join('')||'<p class="note">No honorees this year.</p>'}${(a.tro||[]).filter(x=>x.team===LG.user).map(x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)}</span></span><span class="tag gold">${esc(x.n)}</span></div>`).join('')}${a.coy===LG.user?'<div class="lrow"><span>You were named Coach of the Year.</span><span class="tag gold">COY</span></div>':''}</div><button class="btn sm ghost" id="awView-0" style="margin-top:10px">All ${h.season} awards</button></div></div>
    ${typeof heisCeremonyHTML==='function'?heisCeremonyHTML(a.heisman):''}
    <button class="btn wide" id="offNext">Continue to departures</button>`;
  }
  if(o.stage==='departures'){const d=o.dep;const li=(arr,f)=>arr.length?arr.map(f).join(''):'<p class="note">None.</p>';
    return `${prog}<div class="grid2"><div class="card"><div class="h2">Graduating seniors</div><div class="list">${li(d.grads,x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)}</span></span>${`<span class="ovr">${tOvr99(x.ovr)}</span>`}</div>`)}</div></div>
    <div class="card"><div class="h2">Early NFL declarations</div><div class="list">${li(d.declares,x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)}</span></span>${`<span class="ovr">${tOvr99(x.ovr)}</span>`}</div>`)}</div></div></div>
    ${typeof rbHofCeremonyHTML==='function'?rbHofCeremonyHTML():d.hof&&d.hof.length?`<div class="card hero"><div class="eyebrow">Hall of Fame</div><div class="h2">${esc(d.hof.join(', '))} ${d.hof.length>1?'enter':'enters'} the ${esc(u.city)} Hall of Fame</div></div>`:''}
    ${typeof draftHTML==='function'?draftHTML():''}
    <div class="grid2"><div class="card"><div class="h2">Pro draft picks</div><div class="list">${li(d.drafted,x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)}</span></span><span class="tag ${x.round===1?'gold':''}">Round ${x.round} · pick ${x.pick}${x.overall?` (No. ${x.overall})`:''}</span></div>`)}</div><p class="note">Draft picks boost your program's reputation with recruits.</p></div>
    ${d.portalOut.length?`<div class="card"><div class="h2">Entered the transfer portal</div><div class="list">${li(d.portalOut,x=>`<div class="lrow"><span class="l"><span class="num">${x.pos}</span><span>${esc(x.name)}</span></span>${`<span class="ovr">${tOvr99(x.ovr)}</span>`}</div>`)}</div></div>`:`<div class="card"><div class="h2">Next: carousel and portal</div><p class="note">Coaching changes come first. Then the January transfer window: players who want more snaps, more NIL or a fresh start after a coaching change can enter, and you get a chance to keep your best ones. ${esc(PORTAL_RULE)}</p></div>`}</div>
    <button class="btn wide" id="offNext">Continue to the coaching carousel</button>`}
  if(o.stage==='carousel')return carouselHTML(prog);
  if((o.stage==='portal'||o.stage==='spring')&&o.pw)return portalHTML(prog);
  if(o.stage==='carousel-old'){
    return `${prog}<div class="card hero"><div class="eyebrow">Coaching carousel</div><div class="h2">${o.fired?'You have been fired. These programs want to talk.':'Other programs want to hire you.'}</div><div class="list">${o.offers.map(id=>{const t=T(id);return `<div class="lrow"><span class="l">${badge(t)}<span><b>${esc(teamName(t))}</b><br><small class="note">${confName(t.conf)} · ${`Prestige ${t.prestige}/5`} · OVR ${tOvr99(teamOvr(t))}</small></span></span><button class="btn sm" id="offer-${id}">Take the job</button></div>`}).join('')}</div>${o.fired?'':'<button class="btn ghost" id="stayPut">Stay at '+esc(u.city)+'</button>'}</div>`;
  }
  if(o.stage==='portal'){
    return `${prog}<div class="card"><div class="setrow"><div class="h2">Transfer portal</div><span class="pill gold">${money(LG.nil)} NIL available</span></div><p class="note">Sign experienced players using your NIL collective. Transfers keep their class year. Roster: ${u.roster.length}/${ROSTER_CAP}.</p>
    <div class="list">${o.portal.map((p,i)=>`<button class="rrow ${p.signed?'sel':''}" id="tp-${i}"><span class="num">${p.pos}</span><span class="meta"><b>${esc(fullName(p))} <small>${yrStr(p)} · from ${esc(T(p.from).city)}</small></b><span class="attrs">${PATTR[p.pos].map(k=>`<span>${attrShort(p.pos,k)} ${`<span class="ovr">${a99(p[k])}</span>`}</span>`).join('')}</span></span><span class="pill">${p.signed?'Signed':money(portalCost(p))}</span></button>`).join('')}</div>
    <button class="btn wide" id="offNext">Continue to class review</button></div>`;
  }
  if(o.stage==='recruit'&&!o.recruits)return rcReviewHTML(prog);   /* season-long recruiting: review the class before Signing Day */
  if(o.stage==='signing'&&!o.signing)return rcSigningHTML(prog);
  if(o.stage==='recruit'){   /* older saves that reached the point-based board keep it */
    const spent=sum(o.recruits.filter(r=>r.offered).map(recruitCost)),left=o.rp+o.nilBoost-spent,visits=o.recruits.filter(r=>r.visit).length;
    return `${prog}<div class="card"><div class="setrow"><div class="h2">Recruiting board</div><div class="pills"><span class="pill gold">${left} points left</span><span class="pill">${visits}/3 official visits</span></div></div>
    <p class="note">Offer scholarships with recruiting points (two per star, minus one). Interest is each recruit's chance of signing with you on Signing Day; an official visit adds 20%. Prestige, fan approval and titles raise interest.</p>
    <div class="setrow"><span class="note">Boost your budget with NIL: ${money(150)} per point (${o.nilBoost}/5 used)</span><button class="btn sm ghost" id="nilBoost" ${LG.nil<150||o.nilBoost>=5?'disabled':''}>+1 point</button></div>
    <div class="list">${o.recruits.map((r,i)=>`<div class="rrow ${r.offered?'sel':''}"><span class="num">${r.pos}</span><span class="meta"><b>${esc(fullName(r))} ${starStr(r.stars)}</b><small>${esc(r.home)} · ${PATTR[r.pos].map(k=>attrShort(r.pos,k)+' '+a99(r[k])).join(' · ')}</small><span style="display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;font-size:11px;color:var(--mute)"><span>Interest</span>${meterHTML(r.interest+(r.visit?20:0))}<b>${Math.min(99,r.interest+(r.visit?20:0))}%</b></span></span>
      <span class="btns" style="flex-direction:column;gap:6px"><button class="btn sm ${r.offered?'ghost':''}" id="rof-${i}">${r.offered?'Withdraw':'Offer · '+recruitCost(r)}</button>${r.offered?`<button class="btn sm ghost" id="rvi-${i}" ${!r.visit&&visits>=3?'disabled':''}>${r.visit?'Cancel visit':'Official visit'}</button>`:''}</span></div>`).join('')}</div>
    <button class="btn wide" id="offNext">Go to Signing Day</button></div>`;
  }
  if(o.stage==='signing'){const s=o.signing;
    return `${prog}<div class="card hero"><div class="eyebrow">National Signing Day</div><div class="h1">Class rank #${s.classRank}</div><div class="list">${s.res.map(r=>`<div class="lrow"><span class="l"><span class="num">${r.pos}</span><span>${esc(r.name)} ${starStr(r.stars)}</span></span><span class="tag ${r.ok?'ok':'hot'}">${r.ok?'Signed':'Chose another school'}</span></div>`).join('')||'<p class="note">You made no offers.</p>'}</div>
    <p class="note">Top classes: ${s.top.map(id=>esc(T(id).city)).join(', ')}. Open roster spots will be filled with walk-ons.</p><button class="btn wide" id="offNext">Continue to the spring portal</button></div>`;
  }
  return '';
}
function bindOffseason(){
  if(LG.phase!=='offseason'||LG.rtg)return;const o=LG.off;
  on('offNext',()=>{
    if(o.stage==='recap'){departures(LG);o.stage='departures'}
    else if(o.stage==='departures'){runCarousel(LG);o.stage='carousel'}
    else if(o.stage==='carousel')return;   /* bindCarousel */
    else if((o.stage==='portal'||o.stage==='spring')&&o.pw==='ret')portalOpen(LG);
    else if((o.stage==='portal'||o.stage==='spring')&&o.pw==='open')portalResolve(LG);
    else if(o.stage==='portal'){rcEnsure(LG);o.stage='recruit'}
    else if(o.stage==='recruit'){if(o.recruits){signingDay(LG);LG.recruit=null}else rcSigningDay(LG);o.stage='signing'}
    else if(o.stage==='signing'){portalStart(LG,'s');o.stage='spring'}   /* 04j: the spring transfer window */
    else if(o.stage==='spring'){const camp=startNewSeason(LG);saveNow();showHub('home');$('#hubScroll').scrollTop=0;banner(LG.season+' season','var(--team)');if(LG.devRep&&LG.devRep.s===LG.season){DEV_PEND=LG.season;setTimeout(devRepHome,900)}else toast(`Camp: ${camp.length} rating upgrades`);return}   /* the report lists the camp upgrades (no toast over its header) */
    saveNow();showHub('home');$('#hubScroll').scrollTop=0;
  });
  if(o.stage==='carousel')bindCarousel();
  if((o.stage==='portal'||o.stage==='spring')&&o.pw)bindPortal();
  if(o.stage==='portal'&&!o.pw)o.portal.forEach((p,i)=>on('tp-'+i,()=>{const u=T(LG.user);const c=portalCost(p);
    if(p.signed){p.signed=false;LG.nil+=c;u.roster=u.roster.filter(x=>x.id!==p.id);const src=T(p.from);if(!src.roster.some(x=>x.id===p.id)&&p.from!==LG.user)src.roster.push(stripPortal(p))}
    else{if(LG.nil<c){toast('Not enough NIL');return}if(u.roster.length>=ROSTER_CAP){toast('Roster is full');return}p.signed=true;LG.nil-=c;const src=T(p.from);src.roster=src.roster.filter(x=>x.id!==p.id);u.roster.push(stripPortal(p));assignNumbers(u)}
    saveNow();rerender()}));
  if(o.stage==='recruit'&&o.recruits){
    on('nilBoost',()=>{if(LG.nil>=150&&o.nilBoost<5){LG.nil-=150;o.nilBoost++;saveNow();rerender()}});
    o.recruits.forEach((r,i)=>{on('rof-'+i,()=>{const spent=sum(o.recruits.filter(x=>x.offered).map(recruitCost));if(r.offered){r.offered=false;r.visit=false}else if(spent+recruitCost(r)<=o.rp+o.nilBoost)r.offered=true;else{toast('Not enough points');return}saveNow();rerender()});
      on('rvi-'+i,()=>{const v=o.recruits.filter(x=>x.visit).length;if(r.visit)r.visit=false;else if(v<3)r.visit=true;saveNow();rerender()})});
  }
}
function stripPortal(p){const q={...p};delete q.from;delete q.signed;q.num=0;q.ss=newSS();q.cond=100;q.inj=0;return q}

/* openPackImport lives in 02c-packs.js */

/* ---------- v5: social feed, team pages ---------- */
function hubFeed(){
  const f=(LG.feed||[]);
  return leagueNewsHTML()+`<div class="card"><div class="h2">The feed</div><p class="note">Fan reactions from around the country. Every account is made up.</p>
    ${f.length?f.slice(0,60).map(x=>`<div class="post"><span class="av" style="background:${x.c}">${esc(x.n.split(' ').map(w=>w[0]).join('').slice(0,2))}</span><div><div class="h">${esc(x.n)} <small>${esc(x.h)} · ${x.s} wk ${x.wk}</small></div><p>${esc(x.t)}</p><div class="eng">${x.likes.toLocaleString()} likes · ${Math.round(x.likes/7).toLocaleString()} reposts${x.team!=null&&T(x.team)?` · <span data-team="${x.team}" style="color:var(--fg);text-decoration:underline">${esc(T(x.team).abbr)}</span>`:''}</div></div></div>`).join(''):'<p class="note">Play a week and the feed fills up.</p>'}</div>`;
}
function openTeamPage(id){
  const t=T(id);if(!t)return;const L=LG;let tab='overview';
  const games=[];L.weeks.forEach((w,wi)=>w.games.forEach(g=>{if(g.h===id||g.a===id)games.push({g,wi,w})}));
  const render=()=>{
    const rk=rankOf(id),pw=L.power&&L.power[id]!=null?L.power[id]:null;
    const top=POS_ORDER.flatMap(pos=>starters(t,pos)).sort((a,b)=>ovr99(b)-ovr99(a));
    let body='';
    if(tab==='overview'){const ts=t.rec,g=ts.w+ts.l;body=`<div class="kpis"><div><em>Record</em><b>${recStr(t)}</b></div><div><em>Conference</em><b>${ts.cw}–${ts.cl}</b></div><div><em>Overall</em><b>${tOvr99(teamOvr(t))}</b></div><div><em>Offense</em><b>${tOvr99(offOvr(t))}</b></div><div><em>Defense</em><b>${tOvr99(defOvr(t))}</b></div><div><em>Scheme</em><b>${esc(schemeOf(t))}</b></div><div><em>Points / game</em><b>${g?(ts.pf/g).toFixed(1):'—'}</b></div><div><em>Allowed / game</em><b>${g?(ts.pa/g).toFixed(1):'—'}</b></div><div><em>Power rating</em><b>${pw!=null?(pw>0?'+':'')+pw.toFixed(1):'—'}</b></div></div>
      ${t.trophy&&T(t.rival)?`<p class="note">Rivalry: ${esc(t.trophy)} vs ${esc(T(t.rival).city)}. ${esc(seriesText(t,T(t.rival)).replace(t.trophy+'. ',''))}</p>`:''}
      ${teamStaffHTML(t)}
      <div class="eyebrow">Top players</div><div class="list">${top.slice(0,8).map(p=>`<div class="lrow"><span class="l"><span class="num">${p.pos}</span>${photoHTML(p,32,'',t)}<span><b>${esc(fullName(p))}</b> <small class="note">#${p.num} · ${['Fr','So','Jr','Sr'][p.yr-1]||''}</small></span></span><span>${ovrTag(p)}</span></div>`).join('')}</div>`}
    else if(tab==='roster'){body=POS_ORDER.map(pos=>`<div class="eyebrow" style="margin-top:6px">${pos}</div><div class="list">${depth(t,pos).map(p=>`<div class="lrow"><span class="l">${photoHTML(p,34,'',t)}<span>${esc(fullName(p))} <small class="note">${['Fr','So','Jr','Sr'][p.yr-1]||''}${p.inj>0?' · injured':''}</small></span></span><span><small class="note">${esc(statLine(p))}</small> ${ovrTag(p)}</span></div>`).join('')}</div>`).join('')}
    else{body=`<div class="list">${games.map(({g,w})=>{const home=g.h===id,o=T(home?g.a:g.h),done=g.hs!=null,us=home?g.hs:g.as,them=home?g.as:g.hs;return `<div class="lrow"><span class="l"><small class="note" style="min-width:64px">${esc(w.label)}</small>${home?'vs':'@'} ${badge(o,'sm')} ${rankTag(o.id)}${esc(o.city)}</span><span class="${done?(us>them?'res-w':'res-l'):'note'}">${done?(us>them?'W ':'L ')+us+'–'+them:esc(g.tag||'')}</span></div>`}).join('')||'<p class="note">No games yet.</p>'}</div>`}
    openModal(`<div style="display:flex;gap:14px;align-items:center">${badge(t,'xl')}<div style="min-width:0"><div class="eyebrow">${esc(confName(t.conf,L))} · ${t.div}${rk?' · #'+rk:''}</div><div class="h2" style="font-size:24px">${esc(teamName(t))}</div><div class="note">${esc(t.stadium||'')}</div>${typeof fsBandText==='function'?`<div class="note tp-band">Band: ${esc(fsBandText(t))}</div>`:''}</div></div>
      <div class="seg" id="tpTabs">${[['overview','Overview'],['roster','Roster'],['schedule','Schedule']].map(([k,l])=>`<button data-v="${k}" aria-pressed="${k===tab}">${l}</button>`).join('')}</div>${body}<div class="btns"><button class="btn ghost" id="tpUni">Uniforms</button><button class="btn ghost" id="tpEdit">Edit school</button><button class="btn ghost" id="tpClose">Close</button></div>`,true);
    $('#tpTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.v;render()});on('tpClose',closeModal);
    on('tpUni',()=>openUniEditor(id,()=>openTeamPage(id)));on('tpEdit',()=>openEditor(id,()=>openTeamPage(id)));
  };render();
}
document.addEventListener('click',e=>{const el=e.target.closest&&e.target.closest('[data-team]');if(!el||!LG)return;if(!$('#hub').hidden||!$('#modal').hidden){e.stopPropagation();openTeamPage(+el.dataset.team)}},true);
