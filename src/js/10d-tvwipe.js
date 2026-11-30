/* =========================================================
   10d · TV transitions: broadcast wipes between screens
   A skewed band in team colours sweeps across with the network's mark on it (07d NETS / netWM):
     tvWipe(kind, fn, o)  cover, run fn while covered, reveal (hub tab switches; the swap waits ~130 ms)
     tvCover(kind, o)     the screen already changed this frame: start covered and sweep off (entering a game, the
                          pregame and halftime shows, back to the field, postgame, the CFP reveal, back to the hub).
                          Nothing in the game waits for it.
   o: {team, team2, label, net, ms}. 300–420 ms; input is blocked only while the band is on screen.
   Reduce motion (Settings → Broadcast; Auto follows the iPhone setting) turns the sweep into a short fade in place.
   Hooks are wrappers (showHub, startUserGame, BC.pregame / BC.halftime, cfpShow) and observers on #post and #studio,
   so the screens themselves are untouched.
   ========================================================= */
const TVW={busy:false,t:0,at:0};
function tvReduce(){const v=typeof LG!=='undefined'&&LG&&LG.settings?LG.settings.reduceMotion:'auto';if(v==='on'||v===true)return true;if(v==='off'||v===false)return false;
  try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}}
function tvEl(){let e=document.getElementById('tvw');if(e)return e;e=document.createElement('div');e.id='tvw';e.setAttribute('aria-hidden','true');
  e.innerHTML='<div class="st"><i class="s0"></i><i class="s1"></i><i class="s2"></i><b class="pn"><span class="tx"></span><span class="rb"><span class="in"><span class="mk"></span><em class="lb"></em></span></span></b><i class="s3b"></i><i class="s3"></i><i class="s4"></i></div>';document.body.appendChild(e);return e}
function tvHubNet(){try{const g=typeof userGameThisWeek==='function'?userGameThisWeek():null;return g&&typeof netFor==='function'?netFor(g,LG):''}catch(e){return ''}}
function tvLook(o){const inGame=!!(S.home&&S.phase!=='hub'),u=typeof LG!=='undefined'&&LG&&typeof T==='function'?T(LG.user):null,t=o.team||(inGame?hostT():u),t2=o.team2||(inGame?(t===S.home?S.away:S.home):null);
  const c1=t&&t.c1||'#1B2A41',c2=t&&t.c2&&t.c2.toLowerCase()!==String(c1).toLowerCase()?t.c2:'#F2F3F5',c3=t2&&t2.c1||'#0B0F16';
  const net=o.net||(inGame&&typeof BC!=='undefined'&&BC.net)||(typeof netForced==='function'&&netForced())||tvHubNet()||'gln';
  const c4=typeof lum==='function'&&lum(c2)<.16?'#F2F3F5':c2;   // ribbon edges and the divider must read on the dark ribbon
  return {c1,c2,c3,c4,net}}
function tvRun(kind,o,mode){const e=tvEl(),k=tvLook(o),rm=tvReduce(),dur=o.ms||(mode==='out'?380:kind==='tab'?300:420);
  e.style.setProperty('--c1',k.c1);e.style.setProperty('--c2',k.c2);e.style.setProperty('--c3',k.c3);e.style.setProperty('--c4',k.c4);e.style.setProperty('--ink',typeof inkOn==='function'?inkOn(k.c1):'#fff');e.style.setProperty('--d',dur+'ms');
  e.querySelector('.mk').innerHTML=typeof netWM==='function'?netWM(k.net,'tvw-wm'):'';const lb=e.querySelector('.lb');lb.textContent=o.label||'';lb.hidden=!o.label;
  e.className='';void e.offsetWidth;e.className='on '+mode+(rm?' rm':'')+' k-'+kind;
  clearTimeout(TVW.t);TVW.busy=true;TVW.at=performance.now();TVW.t=setTimeout(()=>{e.className='';TVW.busy=false},dur+30);return dur}
function tvWipe(kind,fn,o){o=o||{};if(TVW.busy||document.hidden){fn();return}const d=tvRun(kind,o,'full');setTimeout(()=>{try{fn()}catch(err){console.error(err)}},Math.round(d*.46))}
function tvCover(kind,o){o=o||{};if(document.hidden)return;if(TVW.busy&&performance.now()-TVW.at<160)return;tvRun(kind,o,'out')}
/* ---------- hooks ---------- */
/* hub: back from a game (or a quit) sweeps the stadium off; tab switches are wrapped where the tabs are built (04 showHub) */
if(typeof showHub==='function'){const _sh=showHub;showHub=function(){const was=S.phase,r=_sh.apply(this,arguments);
  if(was&&!['hub','boot','menu'].includes(was)&&S.phase==='hub')tvCover('hub',{label:''});return r}}
if(typeof startUserGame==='function'){const _g=startUserGame;startUserGame=function(g,snap){const r=_g.apply(this,arguments);
  try{if(S.home)tvCover('game',{label:snap?'Resuming':'Kickoff'})}catch(e){}return r}}
if(typeof BC!=='undefined'){
  const _p=BC.pregame,_h=BC.halftime;
  BC.pregame=function(next){const r=_p.apply(this,arguments);try{tvCover('pre',{label:'Pregame'})}catch(e){}return r};
  BC.halftime=function(next){const r=_h.apply(this,arguments);try{const l=S.score[0]===S.score[1]?null:S.score[0]>S.score[1]?S.home:S.away;tvCover('half',{label:'Halftime',team:l||undefined})}catch(e){}return r}}
if(typeof cfpShow==='function'){const _c=cfpShow;cfpShow=function(){const r=_c.apply(this,arguments);try{if(document.getElementById('cfpShow'))tvCover('cfp',{label:'Playoff rankings',ms:420})}catch(e){}return r}}
/* postgame up: the winner's colours; studio closed (Kick it off / Start the second half): back to the field */
{const post=document.getElementById('post'),st=document.getElementById('studio');
  if(post)new MutationObserver(()=>{if(post.hidden||!S.home)return;const w=S.score[0]===S.score[1]?null:S.score[0]>S.score[1]?S.home:S.away;tvCover('final',{label:'Final',team:w||undefined})}).observe(post,{attributes:true,attributeFilter:['hidden']});
  if(st)new MutationObserver(()=>{if(st.hidden&&S.home&&S.phase!=='hub')tvCover('field',{label:''})}).observe(st,{attributes:true,attributeFilter:['hidden']})}
if(typeof SETTINGS_EXTRA!=='undefined')SETTINGS_EXTRA.push({card:'Broadcast',key:'reduceMotion',label:'Reduce motion',opts:[['auto','Auto'],['on','On'],['off','Off']],def:'auto',
  note:'Screen transitions become a quick fade instead of a sweep. Auto follows the iPhone’s Reduce Motion setting.'});
