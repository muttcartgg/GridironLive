/* =========================================================
   06d · Settings › Controller: glyphs, vibration, adaptive triggers, stick deadzone, pass style, and the button map
   (a generic controller outline drawn here, one view each for the line, passing, the ball carrier, defense and menus).
   Stored in LG.settings: padGlyph auto|ps|xb · padRumble · padTrig · padDz .08–.35 · padPass hold|bullet.
   ========================================================= */
const PMAP={
  pre:{n:'At the line',LT:'Change play',LB:'Hard count',UP:'Adjust menu',RT:'Kill call',RB:'Protection',Y:'Hot route',B:'Motion',X:'Audible',A:'Snap',TP:'Timeout',
    note:'Hot route and motion: press the button, then the receiver’s button, then pick with the d-pad. Audible: ✕ ○ □ △ or the d-pad pick a slot. L2 backs out.'},
  pass:{n:'Passing',LT:['Hold + button','low throw'],LB:['Hold + button','lob'],LS:'Move',RT:'Scramble',RB:'Throw to him',Y:'Throw to him',B:'Throw to him',X:'Throw to him',A:'Throw to him',RS:['Flick to throw','R3: throw away'],
    note:'Each receiver wears a button. Press for a touch pass, hold for a bullet (Pass style can make every throw a bullet).'},
  run:{n:'Ball carrier',LT:'Pitch (option)',LB:'Protect the ball',LS:'Run',RT:['Sprint','costs stamina'],RB:'Stiff arm',Y:'Hurdle',B:'Spin',X:['Dive','QB: slide'],A:'Burst',RS:['↔ juke · ↑ truck','half turn: spin'],
    note:'Moves share a short recovery, like the touch moves. Sprinting tires him faster; on a DualSense, R2 stiffens as he tires.'},
  def:{n:'Defense',LB:['LB shift','at the line'],RB:['Line shift','live: strip'],RT:'Sprint',Y:['Adjust','live: play the ball'],B:'Switch',X:['Calls','live: dive · swat'],A:'Tackle',LS:['Move','tilt + ○: pick a man'],RS:['Flick ↑','hit stick'],TP:'Timeout',
    note:'At the line ○ jumps to the man nearest the ball, then cycles. □ opens the coordinator’s picks, △ the Adjust menu.'},
  menu:{n:'Menus',LT:'Page up',LB:'Previous tab',DPAD:'Move',LS:'Move',RT:'Page down',RB:'Next tab',B:'Back · close',A:'Select',RS:'Scroll',
    note:'Every screen: the hub, call sheets, Adjust menus, Playbook, the play creator, practice, the studio and pop-ups.'}};
/* one key in the map's own drawing (PlayStation shapes or Xbox letters) */
function pmGlyph(k,x,y){
  const g=padGS(),c=(PG_COL[g]||PG_COL.ps)[k],t=(PG_T[g]||PG_T.ps)[k]||k;
  if(c&&g==='ps'){const s=3.6;return `<g class="gl" stroke="${c}">${k==='A'?`<path d="M${x-s} ${y-s}l${2*s} ${2*s}M${x+s} ${y-s}l${-2*s} ${2*s}"/>`:k==='B'?`<circle cx="${x}" cy="${y}" r="${s+.4}"/>`:k==='X'?`<rect x="${x-s}" y="${y-s}" width="${2*s}" height="${2*s}"/>`:`<path d="M${x} ${y-s-.6}L${x+s+.6} ${y+s-.4}H${x-s-.6}z"/>`}</g>`}
  if(c)return `<text class="k" x="${x}" y="${y+.5}" style="fill:${c};font-size:10px">${t}</text>`;
  return `<text class="k" x="${x}" y="${y+.5}">${t}</text>`;
}
const PM_POS={LT:[96,24,40,12],RT:[224,24,40,12],LB:[100,40,36,8],RB:[224,40,36,8]};
const PM_FACE={Y:[250,82],B:[264,96],X:[236,96],A:[250,110]};
/* the order of the list under the picture, and where each key's numbered callout sits on the picture */
const PM_ORD=['LT','LB','RT','RB','UP','DPAD','Y','B','X','A','LS','RS','TP'];
const PM_NUM={LT:[84,30],LB:[88,44],RT:[276,30],RB:[272,44],UP:[90,80],DPAD:[90,80],Y:[250,67],B:[280,96],X:[220,96],A:[250,125],LS:[146,147],RS:[214,147],TP:[180,47]};
/* the picture: a generic controller, the keys this view uses lit, each with its number */
function padMapSVG(v){
  const V=PMAP[v]||PMAP.pre,on=k=>V[k]!=null?' on':'',T=PG_T[padGS()]||PG_T.ps,keys=PM_ORD.filter(k=>V[k]!=null);
  let s=`<svg class="pm" viewBox="44 14 272 180" role="img" aria-label="Controller map, ${esc(V.n)}">`;
  s+=`<path class="body" d="M120 52C140 42 220 42 240 52L258 60C284 66 298 92 306 128C314 166 300 186 284 186C270 186 262 176 252 160L240 142C214 136 146 136 120 142L108 160C98 176 90 186 76 186C60 186 46 166 54 128C62 92 76 66 102 60Z"/>`;
  for(const k in PM_POS){const [x,y,w,h]=PM_POS[k];s+=`<rect class="key${on(k)}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h>9?5:3}"/><text class="k" x="${x+w/2}" y="${y+h/2}" style="font-size:${h>9?8.5:7}px">${T[k]}</text>`}
  s+=`<rect class="key${on('TP')}" x="152" y="56" width="56" height="30" rx="5"/><rect class="key" x="214" y="58" width="10" height="6" rx="2"/><rect class="key" x="136" y="58" width="10" height="6" rx="2"/>`;
  s+=`<path class="key${V.UP||V.DPAD?' on':''}" d="M105 80h10v11h11v10h-11v11h-10v-11h-11v-10h11z"/>${V.UP&&!V.DPAD?'<path d="M107 82h6v7h-6z" fill="#F2C230"/>':''}`;
  for(const k in PM_FACE){const [x,y]=PM_FACE[k];s+=`<circle class="key${on(k)}" cx="${x}" cy="${y}" r="6.6"/>${pmGlyph(k,x,y)}`}
  s+=`<circle class="key${on('LS')}" cx="146" cy="124" r="12"/><circle class="key" cx="146" cy="124" r="6"/><circle class="key${on('RS')}" cx="214" cy="124" r="12"/><circle class="key" cx="214" cy="124" r="6"/>`;
  keys.forEach((k,i)=>{const [x,y]=PM_NUM[k];s+=`<circle class="num" cx="${x}" cy="${y}" r="6.4"/><text class="n" x="${x}" y="${y+.4}">${i+1}</text>`});
  return s+'</svg>';
}
/* the list: number, the key's glyph, what it does (readable at phone size) */
function padMapList(v){const V=PMAP[v]||PMAP.pre;
  return `<ol class="pmap-list">${PM_ORD.filter(k=>V[k]!=null).map((k,i)=>{const e=V[k],[t,sub]=Array.isArray(e)?e:[e,''];
    return `<li><span class="pmn">${i+1}</span>${pgHTML(k)}<span class="pmt"><b>${esc(t)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span></li>`}).join('')}</ol>`}
function padMapHTML(){
  const v=PMAP[PAD.mapV]?PAD.mapV:'pre',g=padGS();
  const st=PAD.on?`<i class="dot on"></i>Controller connected · ${g==='xb'?'Xbox':'PlayStation'} glyphs`:`<i class="dot"></i>No controller connected · pair one in iPhone Settings › Bluetooth`;
  return `<div class="pmap" id="padMap"><div class="pmap-st">${st}</div><div class="pmap-tabs" role="group" aria-label="Button map">${Object.entries(PMAP).map(([k,x])=>`<button data-pm="${k}" aria-pressed="${k===v}">${esc(x.n)}</button>`).join('')}</div><div class="pmap-b">${padMapSVG(v)}${padMapList(v)}</div><p class="pmap-note">${esc(PMAP[v].note)} ${pgHTML('START')} pauses.</p></div>`;
}
function padMapBind(){const m=$('#padMap');if(!m)return;m.querySelectorAll('[data-pm]').forEach(b=>b.onclick=()=>{ac();PAD.mapV=b.dataset.pm;const f=PAD.focus===b;m.outerHTML=padMapHTML();padMapBind();if(f)padFocus(document.querySelector(`#padMap [data-pm="${PAD.mapV}"]`),true)})}
SETTINGS_EXTRA.push({card:'Controller',key:'padGlyph',label:'Button glyphs',opts:[['auto','Auto'],['ps','PlayStation'],['xb','Xbox']],def:'auto',note:'Auto reads the controller. Other pads use PlayStation glyphs.',after:()=>{PAD.legK='';padHints()}});
SETTINGS_EXTRA.push({card:'Controller',key:'padRumble',label:'Controller vibration',bool:true,opts:[[1,'On'],[0,'Off']],def:true,note:'Hits, sacks, touchdowns and turnovers rumble in your hands (the phone buzzes when the controller can’t).',after:()=>padNative(true)});
SETTINGS_EXTRA.push({card:'Controller',key:'padTrig',label:'Adaptive triggers',bool:true,opts:[[1,'On'],[0,'Off']],def:true,note:'DualSense: R2 sprint stiffens as your player tires.',after:()=>{PAD.trig=-9}});
SETTINGS_EXTRA.push({card:'Controller',key:'padDz',label:'Stick deadzone',range:[.08,.35,.01],def:.18,fmt:v=>Math.round(v*100)+'%',note:'Raise it if a worn stick drifts.'});
SETTINGS_EXTRA.push({card:'Controller',key:'padPass',label:'Pass style',opts:[['hold','Press / hold'],['bullet','Always bullet']],def:'hold',note:'Press a receiver’s button for a touch pass, hold it for a bullet.'});
SETTINGS_EXTRA.push({card:'Controller',id:'padMap',html:()=>padMapHTML(),bind:padMapBind});
