/* =========================================================
   08xv · Highlight videos: one clip, the game's top plays or the season's, saved as a real video file
   RENDER    the clips replay in the real 3D renderer (08x hlStage / hlApply: the broadcast angle at speed, then the
             slow-motion replay angle), with the renderer held at the output size: 1280×720, or 1080×1920 for stories
             (G3 at half that size and pixel ratio 2; 08v adaptation held; g3Size skipped until it is put back). Each
             frame the WebGL picture is drawn into a 2D canvas with the dressing: the score bug as it was at that play,
             the lower third, the network bug, REPLAY and the slow-motion letterbox, team-colour wipes between shots,
             intro and outro cards in team colours (the pack logo when one loads CORS-clean, else the monogram).
             canvas.captureStream(30) + the game's WebAudio mix (crowd, band, hits, whistles: the four buses before
             the master, so the Sound switch only silences the speakers) → MediaRecorder: MP4 / H.264 where the
             browser records it (iOS 14.3+), WebM otherwise. The timeline runs on the wall clock: the file is as long
             as the plan, a slow frame only repeats a picture.
   SAVE      iOS: window.webkit.messageHandlers.video gets the file as base64 chunks of 512 KB:
               {op:'begin',id,name,mime,size,chunks} {op:'chunk',id,seq,data} {op:'end',id,size,chunks} {op:'cancel',id}
             each chunk answered by window.__videoAck(id,seq,ok) (four in flight), the end by window.__videoDone(id,
             {ok,detail}) once the share sheet (Save Video, AirDrop, Messages) closes; {op:'awake',on} keeps the screen
             on while rendering (the browser's Wake Lock where it exists). A browser downloads the file.
   UI        Save video / Save reel in the theater (08x), the post-game Highlights card, Home's Highlights card (last
             game, the season's top plays, every clip), the studio recap (04g); a format sheet; progress with Cancel.
   ========================================================= */
const VXF={land:{W:1280,H:720,bps:4e6,lab:'Landscape',sub:'16:9 · 1280×720'},vert:{W:1080,H:1920,bps:6e6,lab:'Vertical',sub:'9:16 · 1080×1920 · stories'}};
const VXK={FPS:30,TV:10,TVR:8,INTRO:3,OUTRO:3,WIPE:.3,CHUNK:524288,WIN:4,GAME:6,SEASON:8,WAIT:20000};
const VX={job:null,wl:null,n:0,last:null,lists:{},send:null};
const VXD="'Barlow Semi Condensed','Arial Narrow',sans-serif",VXT="'Libre Franklin',-apple-system,'Segoe UI',sans-serif";
const VXI={play:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  save:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/></svg>'};
const vxClock=s=>{s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};

/* ---------- what a clip says ---------- */
function vxPl(c,pid){const e=(c.E||[]).find(x=>x[1]===pid);let pl=null;for(const id of [c.u,c.o]){const t=T(id);pl=t&&t.roster?t.roster.find(p=>p.id===pid):null;if(pl)break}
  return {num:e?e[2]:pl?pl.num:null,last:pl&&pl.last||''}}
/* "TOUCHDOWN · #9 Cole · 45-yd run" and the caption under it */
function vxLines(c){const ttl=String(c.ttl||'').replace(/^(GAME-WINNER|GO-AHEAD) · /,''),m=/^(\d+)-YD/.exec(ttl),y=m?m[1]:'',pass=/PASS$|COMPLETION$/.test(ttl);
  let k=c.gw?'GAME-WINNER':(HL_KIND[c.k]||'HIGHLIGHT'),det='';
  if(/^GO-AHEAD/.test(c.ttl||'')&&!c.gw)k='GO-AHEAD '+k;
  if(c.k==='td'||c.k==='big')det=y?`${y}-yd ${pass?'catch':'run'}`:'';
  else if(c.k==='pick6')det=y?`${y}-yd return`:'interception return';
  else if(c.k==='rettd'||c.k==='ret')det=ttl.replace(/ TD$/,'').toLowerCase();
  else if(c.k==='sack'){const l=/LOSS OF (\d+)/.exec(ttl);det=l&&+l[1]>0?`${l[1]}-yd loss`:'quarterback sack';if(/^4TH-DOWN/.test(ttl))det+=' on 4th down'}
  else if(c.k==='to'){const r=/(\d+)-YD RETURN/.exec(ttl);if(/INTERCEPTION/.test(ttl)){k='INTERCEPTION';det=r?`${r[1]}-yd return`:''}else det=/ONSIDE/.test(ttl)?'onside kick recovered':'forced fumble'}
  else if(c.k==='scoop')det='fumble return';else if(c.k==='block')det=ttl.toLowerCase();else if(c.k==='stop')det='turnover on downs';
  const w=c.who&&c.who.length?vxPl(c,c.who[0]):null,who=w&&w.last?(w.num!=null?'#'+w.num+' ':'')+w.last:'';
  const opp=T(c.u===(LG&&LG.user)?c.o:c.u),at=opp?`${c.wl||''}${(c.uh||c.nt?' vs ':' at ')+opp.city}`.trim():c.wl||'';
  return {k,who,det,top:[k,who,det].filter(Boolean).join(' · '),cap:[c.sub,at].filter(Boolean).join(' · ')}}
/* sound cues from the recorded frames: the snap, a pass in the air, the catch, the boot, the hit, the whistle, the crowd */
function vxCues(c,A){const K=c.K,n=c.n,N=(c.E||[]).length,o=N*5,cs=[],last={},D=(n-1)/HL.HZ,kt=Math.min(D,c.ky/HL.HZ);
  const add=(k,t,x)=>{if(last[k]!=null&&t-last[k]<.6)return;last[k]=t;cs.push({t,k,x})};
  if(c.dn)add('hike',0);
  const tk=HL_ANI.tackled,ki=HL_ANI.kick,pu=HL_ANI.punt;
  for(let i=1;i<n;i++){const b=i*K,p=b-K,t=i/HL.HZ,bs=A[b+o+3],pbs=A[p+o+3],pf=A[b+o+7],ppf=A[p+o+7];
    if((bs&1)&&!(pbs&1)&&!(bs&4)&&(pf&1))add('zip',t);
    if((pf&4)&&!(ppf&4))add('catch',t);
    for(let q=0;q<N;q++){const an=A[b+q*5+3]>>5,pa=A[p+q*5+3]>>5;if(an===pa)continue;
      if(an===tk){add('hit',t,c.k==='hit'||c.k==='sack');break}if(an===ki||an===pu){add('thump',t);break}}}
  const sc=c.k==='td'||c.k==='rettd'||c.k==='pick6'||c.k==='scoop',dead=Math.max(.3,D-HL.POST);
  add('crowd',sc?dead-.1:kt+.15,c.team===c.u);add('whistle',dead+.12);
  return cs.sort((a,b)=>a.t-b.t)}
/* ---------- the plan: intro, each clip at speed then its replay, outro (seconds of video) ---------- */
function vxRate(t,kt){const d=Math.abs(t-kt);return d<.45?.26:d<1.1?.26+.74*((d-.45)/.65)**1.4:1}
function vxSlow(a,b,kt){const st=1/120,g=[a];let x=a;while(x<b&&g.length<20000){x+=st*vxRate(x,kt);g.push(Math.min(b,x))}return {g:Float32Array.from(g),st,d:(g.length-1)*st}}
function vxSlowAt(m,lt){const f=clamp(lt/m.st,0,m.g.length-1),i=Math.floor(f),j=Math.min(m.g.length-1,i+1);return m.g[i]+(m.g[j]-m.g[i])*(f-i)}
function vxPlan(clips){const reel=clips.length>1,segs=[];let t=0;const add=s=>{s.t0=t;t+=s.d;s.t1=t;segs.push(s)};
  add({k:'intro',d:VXK.INTRO});
  clips.forEach((c,i)=>{const D=(c.n-1)/HL.HZ,kt=Math.min(D,c.ky/HL.HZ),cap=reel?VXK.TVR:VXK.TV,sc=c.k==='td'||c.k==='rettd'||c.k==='pick6'||c.k==='scoop';
    const a=Math.max(0,Math.min(kt-3,D-cap));add({k:'tv',c:i,a,b:D,d:Math.max(.5,D-a)});
    const ra=Math.max(0,kt-(reel?1.5:2.1)),rb=Math.min(D,kt+(reel?1.8:2.6)+(sc?.8:0)),map=vxSlow(ra,rb,kt);add({k:'rp',c:i,a:ra,b:rb,map,d:Math.max(.5,map.d)})});
  add({k:'outro',d:VXK.OUTRO});return {segs,dur:t}}
/* reels: the game's plays in the order they happened; the season's as a countdown (the best one last) */
const vxSeq=c=>+(String(c.id).split('-').pop())||0;
function vxReel(kind){if(kind==='season')return hlTop().slice(0,VXK.SEASON).reverse();
  return hlGame().slice(0,VXK.GAME).sort((a,b)=>vxSeq(a)-vxSeq(b))}

/* ---------- drawing ---------- */
function vxFit(g,txt,w,size,font,min){let s=size;g.font=font.replace('#',s);while(s>(min||10)&&g.measureText(txt).width>w){s-=1;g.font=font.replace('#',s)}return s}
function vxRect(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
/* a team's mark: the pack logo when it loaded (CORS-clean, 02c logoTexImage), else the monogram on its colours */
function vxMark(j,t,x,y,s,tile){if(!t)return;const g=j.g,im=j.logo[t.id];
  if(tile||!im){g.save();g.fillStyle=t.c1||'#333';g.fillRect(x,y,s,s);const lw=Math.max(2,s*.04);g.strokeStyle=t.c2||'#fff';g.lineWidth=lw;g.strokeRect(x+lw/2,y+lw/2,s-lw,s-lw);
    if(!im){g.fillStyle=inkOn(t.c1||'#333');g.textAlign='center';g.textBaseline='middle';g.font=`800 ${Math.round(s*.48)}px ${VXD}`;g.fillText(monoOf(t),x+s/2,y+s*.53)}g.restore()}
  if(im){const r=Math.min(s/im.naturalWidth,s/im.naturalHeight)*(tile?.8:1),w=im.naturalWidth*r,h=im.naturalHeight*r;g.drawImage(im,x+(s-w)/2,y+(s-h)/2,w,h)}}
/* the network bug (07d's four wordmarks, set in type) */
function vxNet(j,x,y,sz){const g=j.g,id=j.net,k=sz/20;g.save();g.textBaseline='middle';
  if(id==='pyl'){g.font=`italic 800 ${Math.round(22*k)}px ${VXD}`;const w=g.measureText('PYLON').width;g.fillStyle='rgba(8,10,14,.82)';g.fillRect(x-w-30*k,y-16*k,w+40*k,32*k);
    const gr=g.createLinearGradient(0,y-11*k,0,y+11*k);gr.addColorStop(0,'#FF8A3D');gr.addColorStop(1,'#FF5A00');g.fillStyle=gr;g.beginPath();g.moveTo(x-w-20*k,y-11*k);g.lineTo(x-w-13*k,y-11*k);g.lineTo(x-w-15*k,y+11*k);g.lineTo(x-w-22*k,y+11*k);g.fill();
    g.fillStyle='#fff';g.textAlign='right';g.fillText('PYLON',x-4*k,y+1)}
  else if(id==='chk'){g.font=`800 ${Math.round(20*k)}px ${VXD}`;const tx='C H A L K',w=g.measureText(tx).width;g.fillStyle='rgba(8,10,14,.82)';g.fillRect(x-w-18*k,y-17*k,w+28*k,34*k);
    g.fillStyle='#F2F1EC';g.textAlign='right';g.fillText(tx,x-4*k,y-2*k);for(let i=0;i<w;i+=10*k)g.fillRect(x-w-4*k+i,y+9*k,6*k,2*k)}
  else if(id==='hm'){g.font=`800 ${Math.round(21*k)}px ${VXT}`;const w=g.measureText('hashmark+').width;g.fillStyle='rgba(8,10,14,.82)';g.fillRect(x-w-18*k,y-16*k,w+28*k,32*k);
    g.textAlign='right';g.fillStyle='#C8F53C';g.fillText('+',x-4*k,y);const pw=g.measureText('+').width;g.fillStyle='#fff';g.fillText('hashmark',x-4*k-pw,y)}
  else{g.font=`800 ${Math.round(22*k)}px ${VXD}`;const w=g.measureText('GLN').width;g.fillStyle='#F7F6F2';g.fillRect(x-w-34*k,y-16*k,w+34*k,32*k);
    g.fillStyle='#0E0E0F';g.textAlign='left';g.fillText('GLN',x-w-25*k,y+1);g.fillStyle='#E3263A';g.beginPath();g.arc(x-9*k,y,4*k,0,Math.PI*2);g.fill()}
  g.restore()}
/* layout per format: land puts the score bug low and centred, vert keeps everything clear of a story's top and bottom bars */
function vxLay(j){const v=j.H>j.W,k=v?1.45:1;return {v,k,pad:v?64:44,netY:v?150:42,sbY:v?j.H-330:j.H-34-52,ltB:v?j.H-330-28:j.H-34-52-20,tagY:v?150:42}}
/* the score bug as it was at that play: both teams, the score (a touchdown lands on the dead ball), quarter and the running
   clock, down and distance; cached until its text changes */
function vxBug(j,c,gt){const L=vxLay(j),k=L.k,u=T(c.u),o=T(c.o);if(!u||!o)return;const D=(c.n-1)/HL.HZ,dead=Math.max(0,D-HL.POST),sc=[...c.sc];
  const sk=c.k==='td'||c.k==='rettd'||c.k==='pick6'||c.k==='scoop';if(sk&&gt<dead){const i=c.team===c.u?0:1;sc[i]=Math.max(0,sc[i]-6)}
  const clk=c.ot?'OT':`${qName(c.q)} ${fmtClock(Math.max(0,c.clk-Math.min(gt,dead)))}`,dd=c.dn?(c.fdx>=110?`${ordinal(c.dn).toUpperCase()} & GOAL`:`${ordinal(c.dn).toUpperCase()} & ${Math.max(1,Math.round(c.fdx-c.los))}`):'';
  const hot=sk&&gt>=dead&&gt<dead+1.5?(c.team===c.u?0:1):-1,key=[c.id,sc,clk,dd,hot,j.W].join('|');
  if(j.bugK!==key){j.bugK=key;const vis=c.uh||c.nt?[[o,1],[u,0]]:[[u,0],[o,1]],h=Math.round(52*k),tw=Math.round(176*k),cw=Math.round(128*k),dw=dd?Math.round(118*k):0,W=tw*2+cw+dw;
    const cv=j.bugC||(j.bugC=document.createElement('canvas'));cv.width=W;cv.height=h+Math.round(6*k);const g=cv.getContext('2d');g.clearRect(0,0,cv.width,cv.height);
    g.fillStyle='rgba(14,15,17,.94)';g.fillRect(0,0,W,h);
    vis.forEach(([t,i],n)=>{const x=n*tw,col=tvCol(t);g.fillStyle=col;g.fillRect(x,0,Math.round(8*k),h);g.fillStyle='rgba(255,255,255,.06)';g.fillRect(x+Math.round(8*k),0,tw-Math.round(8*k),h);
      const ms=Math.round(34*k),im=j.logo[t.id];if(im){const r=Math.min(ms/im.naturalWidth,ms/im.naturalHeight),w=im.naturalWidth*r,hh=im.naturalHeight*r;g.drawImage(im,x+Math.round(16*k)+(ms-w)/2,(h-hh)/2,w,hh)}
      else{g.fillStyle=t.c1||'#333';g.fillRect(x+Math.round(16*k),(h-ms)/2,ms,ms);g.fillStyle=inkOn(t.c1||'#333');g.font=`800 ${Math.round(17*k)}px ${VXD}`;g.textAlign='center';g.textBaseline='middle';g.fillText(monoOf(t),x+Math.round(16*k)+ms/2,h/2+1)}
      g.fillStyle='#ECE9E2';g.textAlign='left';g.textBaseline='middle';g.font=`800 ${Math.round(23*k)}px ${VXD}`;g.fillText(String(t.abbr||'').toUpperCase(),x+Math.round(58*k),h/2+1);
      g.textAlign='right';g.font=`800 ${Math.round(33*k)}px ${VXD}`;g.fillStyle=hot===i?'#F2C230':'#fff';g.fillText(String(sc[i]),x+tw-Math.round(12*k),h/2+2)});
    g.fillStyle='rgba(255,255,255,.1)';g.fillRect(tw,Math.round(10*k),1,h-Math.round(20*k));
    g.fillStyle='#ECE9E2';g.textAlign='center';g.font=`800 ${Math.round(22*k)}px ${VXD}`;g.fillText(clk,tw*2+cw/2,h/2+1);
    if(dw){g.fillStyle='#F2C230';g.fillRect(tw*2+cw,0,dw,h);g.fillStyle='#191402';g.font=`800 ${Math.round(21*k)}px ${VXD}`;g.fillText(dd,tw*2+cw+dw/2,h/2+1)}
    g.fillStyle=tvCol(T(c.team)||u);g.fillRect(0,h,W,Math.round(6*k))}
  const bw=j.bugC.width;j.g.drawImage(j.bugC,Math.round((j.W-bw)/2),L.sbY)}
/* the lower third, built once per clip: kind tab (goalpost yellow), the line on the team's colour with an angled end, the caption */
function vxLower(j,c){if(j.ltK===c.id&&j.ltC)return j.ltC;const L=vxLay(j),k=L.k,ln=vxLines(c),t=T(c.team)||T(c.u),col=tvCol(t),ink=inkOn(col),max=j.W-L.pad*2;
  const cv=j.ltC||(j.ltC=document.createElement('canvas')),g=cv.getContext('2d'),h1=Math.round(56*k),h2=Math.round(36*k),kt=ln.k,rest=[ln.who,ln.det].filter(Boolean).join(' · ')||String(c.ttl||'').replace(/^(GAME-WINNER|GO-AHEAD) · /,'');
  g.font=`800 ${Math.round(20*k)}px ${VXD}`;const kw=Math.ceil(g.measureText(kt).width)+Math.round(30*k);
  const ts=vxFit(g,rest.toUpperCase(),max-kw-Math.round(48*k),Math.round(34*k),`800 #px ${VXD}`,14);const tw=Math.ceil(g.measureText(rest.toUpperCase()).width)+Math.round(48*k);
  g.font=`600 ${Math.round(18*k)}px ${VXT}`;const cs=vxFit(g,ln.cap,max-Math.round(28*k),Math.round(18*k),`600 #px ${VXT}`,11),cw=Math.ceil(g.measureText(ln.cap).width)+Math.round(28*k);
  const W=Math.min(max,Math.max(kw+tw,cw));cv.width=W;cv.height=h1+(ln.cap?h2:0)+Math.round(8*k);g.clearRect(0,0,cv.width,cv.height);
  g.fillStyle='#F2C230';g.fillRect(0,0,kw,h1);g.fillStyle='#121212';g.font=`800 ${Math.round(20*k)}px ${VXD}`;g.textBaseline='middle';g.textAlign='center';g.fillText(kt,kw/2,h1/2+1);
  const e=Math.round(14*k);g.fillStyle=col;g.beginPath();g.moveTo(kw,0);g.lineTo(Math.min(W,kw+tw),0);g.lineTo(Math.min(W,kw+tw)-e,h1);g.lineTo(kw,h1);g.closePath();g.fill();
  g.fillStyle=ink;g.textAlign='left';g.font=`800 ${ts}px ${VXD}`;if(ink==='#FFFFFF'){g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=4*k;g.shadowOffsetY=1}g.fillText(rest.toUpperCase(),kw+Math.round(16*k),h1/2+2);g.shadowColor='transparent';
  if(ln.cap){g.fillStyle='rgba(8,10,14,.9)';g.fillRect(0,h1,Math.min(W,cw),h2);g.fillStyle='#ECE9E2';g.font=`600 ${cs}px ${VXT}`;g.fillText(ln.cap,Math.round(14*k),h1+h2/2+1)}
  j.ltK=c.id;return cv}
function vxTag(j,txt,bg,ink,x,y){const g=j.g,k=vxLay(j).k;g.save();g.font=`800 ${Math.round(19*k)}px ${VXD}`;const w=g.measureText(txt).width+Math.round(24*k),h=Math.round(34*k);
  g.fillStyle=bg;g.fillRect(x,y-h/2,w,h);g.fillStyle=ink;g.textBaseline='middle';g.textAlign='left';g.fillText(txt,x+Math.round(12*k),y+1);g.restore();return w}
/* intro and outro cards: the team's colour, a darker diagonal, its mark, the title */
function vxCard(j,s,lt){const g=j.g,W=j.W,H=j.H,L=vxLay(j),t=j.team,c1=t&&t.c1||'#2a2d33',c2=t&&t.c2||'#ECE9E2',intro=s.k==='intro',d=s.d;
  const e=x=>1-Math.pow(1-clamp(x,0,1),3),a=e(lt/.45),ink=inkOn(c1),lines=intro?j.card.intro:j.card.outro,ms=L.v?420:250;
  const tx=L.v?L.pad:L.pad+ms+70,tw=W-tx-L.pad,ty=L.v?H*.56:H*.36;
  /* the text block first: the diagonal panel keeps clear of it */
  const fs=vxFit(g,lines[1].toUpperCase(),tw,L.v?104:78,`800 #px ${VXD}`,28),w1=g.measureText(lines[1].toUpperCase()).width;
  const s3=vxFit(g,lines[2],tw,L.v?40:28,`600 #px ${VXT}`,14),w2=g.measureText(lines[2]).width;g.font=`700 ${L.v?34:24}px ${VXT}`;const w0=g.measureText(lines[0].toUpperCase()).width;
  const bot=ty+fs*1.02+s3*2.5+8;
  g.fillStyle=c1;g.fillRect(0,0,W,H);
  const panel=(pts,edge)=>{g.fillStyle='rgba(0,0,0,.34)';g.beginPath();pts.forEach(([x,y],n)=>n?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
    g.fillStyle=c2;g.globalAlpha=.9;g.beginPath();edge.forEach(([x,y],n)=>n?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();g.globalAlpha=1};
  if(L.v){const y0=H*.5-(1-a)*H*.5,y1=y0-H*.06;panel([[0,0],[W,0],[W,y1],[0,y0]],[[0,y0],[W,y1],[W,y1+10],[0,y0+10]])}
  else{const k=H*.35/H,xt=tx+Math.max(w0,w1,w2)+60+k*bot;if(xt<W-40){const x=W-(W-xt)*a;panel([[x,0],[W,0],[W,H],[x-H*.35,H]],[[x-10,0],[x,0],[x-H*.35,H],[x-H*.35-10,H]])}}
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.38)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  const sc=.82+.18*e((lt-.08)/.5),mx=L.v?W/2:L.pad+ms/2+20,my=L.v?H*.28:H*.47;
  if(t){g.save();g.globalAlpha=clamp(lt/.3,0,1);g.translate(mx,my);g.scale(sc,sc);vxMark(j,t,-ms/2,-ms/2,ms,!j.logo[t.id]);g.restore()}
  const ta=e((lt-.18)/.45),dx=(1-ta)*40;g.save();g.globalAlpha=ta;g.textAlign='left';g.textBaseline='alphabetic';
  g.font=`700 ${L.v?34:24}px ${VXT}`;g.fillStyle=ink==='#FFFFFF'?'rgba(255,255,255,.82)':'rgba(11,14,20,.75)';g.fillText(lines[0].toUpperCase(),tx+dx,ty);
  g.fillStyle=ink;g.font=`800 ${fs}px ${VXD}`;if(ink==='#FFFFFF'){g.shadowColor='rgba(0,0,0,.3)';g.shadowBlur=8}
  g.fillText(lines[1].toUpperCase(),tx+dx,ty+fs*1.02);g.shadowColor='transparent';
  g.font=`600 ${s3}px ${VXT}`;g.fillText(lines[2],tx+dx,ty+fs*1.02+s3*1.7);
  g.fillStyle='#F2C230';g.fillRect(tx+dx,ty+fs*1.02+s3*2.5,Math.min(tw,L.v?240:180)*ta,L.v?8:6);g.restore();
  vxNet(j,W-L.pad,L.netY,L.v?30:20);
  if(!intro&&lt>d-.45){g.fillStyle=`rgba(0,0,0,${clamp((lt-(d-.45))/.4,0,1)})`;g.fillRect(0,0,W,H)}}
/* the wipe between shots: a skewed band crosses the frame and covers it at the cut; into a replay it is the charcoal
   REPLAY band, elsewhere the team's colours with its mark */
function vxWipe(j,si,lt){const s=j.segs[si],w=VXK.WIPE;let p=-1,nx=null;
  if(si>0&&lt<w){p=.5+lt/(2*w);nx=s}else if(si<j.segs.length-1&&s.d-lt<w){p=.5-(s.d-lt)/(2*w);nx=j.segs[si+1]}if(p<0||p>1)return;
  const g=j.g,W=j.W,H=j.H,dx=H*.35,bw=W*1.15+dx,cx=-(bw+dx)/2+p*(W+bw+dx),rp=nx.k==='rp',t=j.team,c1=rp?'#16171a':(t&&tvCol(t)||'#2a2d33'),c2=rp?'#F2C230':(t&&t.c2||'#ECE9E2');
  const band=(x0,x1,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(x0+dx/2,0);g.lineTo(x1+dx/2,0);g.lineTo(x1-dx/2,H);g.lineTo(x0-dx/2,H);g.closePath();g.fill()};
  band(cx-bw/2,cx+bw/2,c1);band(cx+bw/2-W*.035,cx+bw/2,c2);band(cx-bw/2,cx-bw/2+W*.012,c2);
  if(Math.abs(p-.5)<.28){g.save();g.globalAlpha=1-Math.abs(p-.5)/.28;const k=vxLay(j).k;
    if(rp){g.fillStyle='#F2C230';g.font=`italic 800 ${Math.round(64*k)}px ${VXD}`;g.textAlign='center';g.textBaseline='middle';g.fillText('REPLAY',cx,H/2)}
    else if(t){const ms=Math.round(150*k);vxMark(j,t,cx-ms/2,H/2-ms/2,ms,!j.logo[t.id])}g.restore()}}
/* the picture: the WebGL canvas (or the 2D view) cover-fitted into the frame */
function vxPicture(j){const g=j.g,W=j.W,H=j.H,gl=typeof G3!=='undefined'&&G3.ok&&G3.cv&&is3D(),src=gl?G3.cv:cv;g.fillStyle='#000';g.fillRect(0,0,W,H);
  const sw=src.width,sh=src.height;if(!sw||!sh)return;const k=Math.max(W/sw,H/sh),dw=sw*k,dh=sh*k;g.drawImage(src,(W-dw)/2,(H-dh)/2,dw,dh);
  /* the dark round the frame at dusk and night (08t g3Overlay2D draws it on the 2D layer, which is not in the video) */
  const vT=gl&&typeof G3T!=='undefined'?G3T.T:null,vn=vT&&!vT.dome?clamp((vT.D-.15)/.85,0,1):0;
  if(vn>.01){const gr=j.vig||(j.vig=(()=>{const r=g.createRadialGradient(W/2,H*.55,Math.min(W,H)*.35,W/2,H*.55,Math.hypot(W,H)*.62);r.addColorStop(0,'rgba(0,0,8,0)');r.addColorStop(.55,'rgba(0,2,12,.12)');r.addColorStop(1,'rgba(0,2,12,.8)');return r})());g.globalAlpha=vn;g.fillStyle=gr;g.fillRect(0,0,W,H);g.globalAlpha=1}}
function vxDress(j,s,c,gt,lt,rt){const g=j.g,W=j.W,H=j.H,L=vxLay(j),k=L.k,D=(c.n-1)/HL.HZ,kt=Math.min(D,c.ky/HL.HZ);
  if(rt<.9){const a=(1-rt)*.9,bh=H*.07;g.fillStyle=`rgba(0,0,0,${a.toFixed(3)})`;g.fillRect(0,0,W,bh);g.fillRect(0,H-bh,W,bh)}
  vxNet(j,W-L.pad,L.netY,L.v?30:20);
  if(s.k==='rp'){const w=vxTag(j,'REPLAY','#F2C230','#121212',L.pad,L.tagY);vxTag(j,HLP.ang==='ez'?'END ZONE':HLP.ang==='low'?'FIELD LEVEL':'REVERSE ANGLE','rgba(8,10,14,.82)','#ECE9E2',L.pad+w,L.tagY)}
  else if(j.tag){const t=T(c.team)||T(c.u),col=tvCol(t);vxTag(j,j.tag,col,inkOn(col),L.pad,L.tagY)}
  vxBug(j,c,gt);
  const on=s.k==='tv'?lt-Math.max(0,Math.min(kt+.3,D-2.5)-s.a):lt-.45;
  if(on>.4&&j.mk&&j.mk.lt==null)j.mk.lt=+j.T.toFixed(2);if(rt<.3&&j.mk&&j.mk.slow==null)j.mk.slow=+j.T.toFixed(2);
  if(on>0){const lt3=vxLower(j,c),a=1-Math.pow(1-clamp(on/.35,0,1),3);g.save();g.globalAlpha=a;g.drawImage(lt3,L.pad-(1-a)*30*k,L.ltB-lt3.height);g.restore()}}

/* ---------- the run ---------- */
function vxMime(){const M=window.MediaRecorder;if(!M||typeof HTMLCanvasElement==='undefined'||!HTMLCanvasElement.prototype.captureStream)return '';
  for(const m of ['video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'])
    try{if(M.isTypeSupported&&M.isTypeSupported(m))return m}catch(e){}
  return ''}
const vxNative=()=>{try{const h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.video;return h&&typeof h.postMessage==='function'?h:null}catch(e){return null}};
function vxAwake(on){const h=vxNative();if(h)try{h.postMessage({op:'awake',on:!!on})}catch(e){}
  try{if(on&&!VX.wl&&navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>{if(VX.job||VX.send)VX.wl=l;else l.release()}).catch(()=>{});else if(!on&&VX.wl){VX.wl.release().catch(()=>{});VX.wl=null}}catch(e){VX.wl=null}}
/* the renderer at the video's size: half the pixels in CSS terms at pixel ratio 2 (the camera fits think in phone-sized
   points), 08v's adaptive ladder held; put back exactly afterwards */
function vxGL(j,on){if(typeof G3==='undefined'||!G3.R)return;const R=G3.R,pp=typeof GQPP!=='undefined'&&GQPP.ok?GQPP.comp:null,q=typeof GQ!=='undefined'?GQ:null;
  if(on){if(j.gl)return;j.gl={pr:R.getPixelRatio(),hold:q?q.hold:false,w:G3.w,h:G3.h};if(q)q.hold=true;const w=j.W/2,h=j.H/2;G3.w=w;G3.h=h;R.setPixelRatio(2);R.setSize(w,h,false);if(pp){pp.setPixelRatio(2);pp.setSize(w,h)}}
  else{const s=j.gl;if(!s)return;j.gl=null;if(q)q.hold=s.hold;R.setPixelRatio(s.pr);if(pp)pp.setPixelRatio(s.pr);G3.w=0;G3.h=0;try{g3Size()}catch(e){console.warn('video: renderer size',e)}G3.vig=null}}
if(typeof g3Camera==='function'&&!g3Camera.vx){const c1=g3Camera;g3Camera=function(dt){const j=VX.job;
  if(!(j&&j.gl&&HLP.on&&HLP.ang==='tv'&&j.W>j.H&&G3.cam))return c1(dt);
  const w=G3.w,h=G3.h;G3.h=Math.round(w/2.16);try{return c1(dt)}finally{G3.w=w;G3.h=h;const c=G3.cam;c.aspect=w/Math.max(1,h);c.updateProjectionMatrix()}};g3Camera.vx=1}
if(typeof g3Size==='function'&&!g3Size.vx){const z0=g3Size;g3Size=function(){if(VX.job&&VX.job.gl)return;return z0.apply(this,arguments)};g3Size.vx=1}
/* the game's sound into the file: crowd, effects, music and the reverb return, before the master (muted: the speakers
   stay silent through the duck, the file still gets the stadium) */
function vxAudio(j){try{if(typeof ac==='function')ac();if(!AC||!MIX||!AC.createMediaStreamDestination)return null;
  const dest=AC.createMediaStreamDestination(),bus=AC.createGain(),cmp=AC.createDynamicsCompressor();cmp.threshold.value=-10;cmp.knee.value=6;cmp.ratio.value=10;cmp.attack.value=.003;cmp.release.value=.2;
  bus.gain.value=.9;bus.connect(cmp).connect(dest);const taps=[MIX.cr,MIX.fx,MIX.mu,MIX.ret].filter(Boolean);taps.forEach(n=>n.connect(bus));
  j.au={dest,bus,cmp,taps,muted:muted,duck:MIX.duck,amb:!AMB};if(muted){MIX.duck=0;muted=false;MIX.mt=false;mixLevels()}
  if(typeof ambStart==='function'&&!AMB)ambStart();try{if(AMB)ambSet(.03)}catch(e){}return dest.stream.getAudioTracks()[0]||null}catch(e){console.warn('video audio',e);return null}}
function vxAudioOff(j){const a=j.au;if(!a)return;j.au=null;try{a.taps.forEach(n=>{try{n.disconnect(a.bus)}catch(e){}});a.bus.disconnect();a.cmp.disconnect()}catch(e){}
  try{if(a.amb&&AMB&&typeof ambStop==='function')ambStop(.5)}catch(e){}
  if(a.muted){muted=true;MIX.duck=a.duck;MIX.mt=true;mixLevels()}try{a.dest.stream.getTracks().forEach(t=>t.stop())}catch(e){}}
function vxSound(q){try{if(q.k==='crowd')sfx(q.x?'roar':'groan');else if(q.k==='hit')sfx('hit',{big:!!q.x});else if(q.k==='whistle')sfx('whistle','short');else if(q.k==='hike')sfx('hike');else if(q.k==='thump'){if(AC&&!muted)bootSound({})}else sfx(q.k)}catch(e){}}
function vxWhoosh(){if(!AC||!MIX)return;A_OUT=MIX.fx;try{noise(.42,1300,.7,.11,'bandpass');noise(.3,420,.8,.07,'lowpass',.05)}catch(e){}A_OUT=null}
/* a clip on stage: decoded once, its cues worked out once */
function vxStage(j,i){if(j.ci===i)return;const c=j.clips[i];if(!j.A[i]){j.A[i]=hlDec(c.f,c.n,c.K);j.cues[i]=vxCues(c,j.A[i])}
  j.ci=i;HLP.i=i;HLP.c=c;HLP.A=j.A[i];hlStage(c);S.phase='hl';j.bugK='';j.ltK='';vxWarm(j)}
/* new teams or a new stadium: built and compiled now, behind the wipe that covers the cut; the time it takes is left out of
   the timeline (the wipe holds for that moment instead of the play losing its first frames) */
function vxWarm(j){if(!(is3D()&&typeof G3!=='undefined'&&G3.R&&typeof t3EnvKey==='function'&&S.home&&S.away))return;let need=true;
  try{need=t3EnvKey()!==G3.key||G3.tkey!==[S.home.id,S.away.id].join('|')||!G3.env}catch(e){}
  if(!need)return;try{hlApply(0);draw(performance.now())}catch(e){console.warn('video warm-up',e)}j.ln=performance.now()}
function vxEnter(j,s){if(s.k==='tv'||s.k==='rp'){vxStage(j,s.c);hlShot(s.k==='tv'?'tv':'iso');HLP.t=s.a;j.cue=0;j.rk=false;
    const cs=j.cues[s.c]||[];if(s.k==='tv')while(j.cue<cs.length&&cs[j.cue].t<s.a-.05)j.cue++;else vxWhoosh()}
  else if(s.k==='outro'){try{if(typeof stadHorn==='function')stadHorn()}catch(e){}}}
function vxFrame(now){const j=VX.job;if(!j||!j.live||j.fin)return;
  if(j.hold){vxCard(j,j.segs[0],0);j.ln=0;return}   // the encoder is starting: the first frame holds, the clock waits
  if(!j.go){j.go=true;j.off=+((performance.now()-(j.recT0||performance.now()))/1000).toFixed(2);try{if(typeof drumline==='function')drumline(false)}catch(e){}}
  const dt=j.ln?Math.min(2,Math.max(0,(now-j.ln)/1000)):0;j.ln=now;j.T=Math.min(j.dur,j.T+dt);   // the recorder's clock: a slow frame repeats a picture, never stretches the video
  let si=Math.max(0,j.si);while(si<j.segs.length-1&&j.T>=j.segs[si].t1)si++;const s=j.segs[si];if(si!==j.si){j.si=si;vxEnter(j,s)}
  const lt=j.T-s.t0;
  if(s.k==='tv'||s.k==='rp'){const c=HLP.c,kt=Math.min((c.n-1)/HL.HZ,c.ky/HL.HZ),gt=s.k==='tv'?Math.min(s.b,s.a+lt):vxSlowAt(s.map,lt),rt=s.k==='rp'?vxRate(gt,kt):1;
    S.ts=rt<.9?rt:1;HLP.t=gt;hlApply(gt);
    const cs=j.cues[s.c]||[];if(s.k==='tv')while(j.cue<cs.length&&cs[j.cue].t<=gt)vxSound(cs[j.cue++]);
    else if(!j.rk&&gt>=kt&&(c.k==='hit'||c.k==='sack'||c.k==='stop')){j.rk=true;vxSound({k:'hit',x:true})}
    if(typeof AMB!=='undefined'&&AMB&&now-(j.amb||0)>250){j.amb=now;try{ambSet(s.k==='rp'?.012:gt>kt?.09:.035)}catch(e){}}
    if(!is3D()&&typeof updateCam==='function')try{updateCam(dt)}catch(e){}
    try{draw(now)}catch(e){console.warn('video draw',e)}
    vxPicture(j);vxDress(j,s,c,gt,lt,rt)}
  else vxCard(j,s,lt);
  vxWipe(j,si,lt);
  if(now-(j.ui||0)>200){j.ui=now;vxUI(j)}
  if(j.T>=j.dur)vxStop(j,false)}
if(typeof hlFrame==='function'&&!hlFrame.vx){const f0=hlFrame;hlFrame=function(real,now){if(VX.job)return vxFrame(now);return f0.apply(this,arguments)};hlFrame.vx=1}
/* start: preload the marks and the fonts, borrow the playback state, size the renderer, wire the recorder */
async function vxRun(clips,o){o=o||{};clips=(clips||[]).filter(c=>c&&c.f).slice(0,VXK.SEASON);
  if(!clips.length||VX.job||VX.send||HLP.on||!hlCanPlay())return false;
  const mime=vxMime();if(!mime){toast('This device cannot record video here');return false}
  const fmt=VXF[o.fmt]||VXF.land,plan=vxPlan(clips),c0=clips[0],uT=T(c0.u),team=o.kind==='clip'?(T(c0.team)||uT):(T(LG.user)||uT);
  const j={id:++VX.n,clips,o,fmt,W:fmt.W,H:fmt.H,mime,segs:plan.segs,dur:plan.dur,si:-1,ci:-1,T:0,A:[],cues:[],chunks:[],logo:{},team,net:c0.net||'gln',
    tag:o.kind==='clip'?'':(o.title||'').toUpperCase(),live:false,fin:false,cancel:false,mk:{}};
  j.card=vxCardText(j);
  j.cv=document.createElement('canvas');j.cv.width=j.W;j.cv.height=j.H;j.g=j.cv.getContext('2d');VX.job=j;vxOverlay(j);
  try{await Promise.race([Promise.all([...new Set(clips.flatMap(c=>[c.u,c.o,c.team]))].map(id=>{const t=T(id);return t&&typeof logoTexImage==='function'?logoTexImage(t,true).then(im=>{if(im)j.logo[id]=im}):null}).concat(
    document.fonts&&document.fonts.load?[document.fonts.load(`800 40px ${VXD}`),document.fonts.load(`600 20px ${VXT}`),document.fonts.load(`700 20px ${VXT}`)]:[])),new Promise(r=>setTimeout(r,2500))])}catch(e){}
  if(j.cancel){vxClose(j);return false}
  /* the state a playback borrows (08x hlEnter); a simmed or fast-forwarded game would silence the crowd */
  HLP.on=true;HLP.q=clips;HLP.i=-1;HLP.o={};HLP.el=null;hlEnter();j.sv={simmed:S.simmed,ff:S.ff};S.simmed=false;S.ff=false;
  try{if(is3D()&&typeof g3Init==='function')g3Init()}catch(e){}
  let rec=null;
  try{vxGL(j,true);vxStage(j,0);const vs=j.cv.captureStream(VXK.FPS),at=vxAudio(j);j.tracks=vs.getVideoTracks().concat(at?[at]:[]);
    rec=new MediaRecorder(new MediaStream(j.tracks),{mimeType:j.mime,videoBitsPerSecond:fmt.bps,audioBitsPerSecond:128000});
    rec.ondataavailable=e=>{if(e.data&&e.data.size&&j.chunks)j.chunks.push(e.data)};
    rec.onstop=()=>vxStopped(j);rec.onerror=e=>{console.warn('video recorder',e&&e.error);j.err='The recorder stopped';vxStop(j,true)};
    j.rec=rec;j.hold=true;rec.onstart=()=>setTimeout(()=>{j.hold=false},300);setTimeout(()=>{j.hold=false},1500);vxCard(j,j.segs[0],0);rec.start(1000);j.recT0=performance.now()}
  catch(e){console.warn('video start',e);j.err='Recording could not start';j.fin=true;vxAudioOff(j);try{(j.tracks||[]).forEach(t=>t.stop())}catch(_){}vxRestore(j);vxClose(j);toast('This device could not start the recording');return false}
  vxAwake(true);j.live=true;j.ln=0;vxUI(j);
  return new Promise(res=>{j.res=res})}
function vxCardText(j){const c=j.clips[0],u=T(c.u),o=T(c.o),t=j.team,vs=c.uh||c.nt?'VS':'AT',kind=j.o.kind;
  const gm=LG.weeks[c.wk]&&LG.weeks[c.wk].games.find(x=>x.h===c.gh&&x.a===c.ga),fin=gm&&gm.hs!=null?`${T(gm.h).abbr} ${gm.hs} · ${T(gm.a).abbr} ${gm.as}`:'';
  if(kind==='season'){const n=j.clips.length;return {intro:[`${c.season} season · highlights`,`Top ${n} plays`,t?teamName(t):''],outro:['Gridiron Live',t?t.city:'',t?`${c.season} · ${recStr(t)}`:'']}}
  if(kind==='clip'){const ln=vxLines(c);return {intro:[ln.k,String(c.ttl||'').replace(/^(GAME-WINNER|GO-AHEAD) · /,''),[c.wl,`${u.city} ${vs.toLowerCase()} ${o.city}`].filter(Boolean).join(' · ')],
    outro:['Gridiron Live',t?t.city:'',fin?`Final · ${fin}`:[c.wl,`${u.city} ${vs.toLowerCase()} ${o.city}`].filter(Boolean).join(' · ')]}}
  return {intro:[[j.o.title||'Game highlights',c.wl].filter(Boolean).join(' · '),`${u.city} ${vs} ${o.city}`,fin?`Final · ${fin}`:`${j.clips.length} plays`],outro:['Gridiron Live',fin?'Final':t?t.city:'',fin||(t?teamName(t):'')]}}
/* the end of the timeline (or Cancel): the recorder flushes; the game's state and renderer are put back at once */
function vxStop(j,cancel){if(j.fin)return;j.fin=true;j.cancel=j.cancel||!!cancel;j.live=false;
  try{if(j.rec&&j.rec.state!=='inactive')j.rec.stop();else vxStopped(j)}catch(e){vxStopped(j)}vxRestore(j);vxUI(j)}
function vxRestore(j){if(j.restored)return;j.restored=true;vxGL(j,false);
  if(HLP.on){HLP.on=false;hlLeave();HLP.q=[];HLP.o=null}if(j.sv){S.simmed=j.sv.simmed;S.ff=j.sv.ff}if(VX.job===j)VX.job=null}
function vxStopped(j){if(j.done)return;j.done=true;vxAudioOff(j);try{(j.tracks||[]).forEach(t=>t.stop())}catch(e){}
  const parts=j.chunks||[];j.chunks=null;vxAwake(false);
  if(j.cancel){vxClose(j);toast(j.err?j.err+' · no video saved':'Video cancelled');if(j.res)j.res({ok:false,cancelled:!j.err,err:j.err||''});return}
  const blob=new Blob(parts,{type:j.mime.split(';')[0]});
  VX.last={size:blob.size,type:blob.type,mime:j.mime,dur:+j.dur.toFixed(2),W:j.W,H:j.H,clips:j.clips.length,marks:j.mk,off:j.off||0,segs:j.segs.map(s=>[s.k,+s.t0.toFixed(2),+s.t1.toFixed(2)]),blob:window.__VXQA__?blob:null};
  if(!blob.size){vxClose(j);toast('The video came out empty · try again');if(j.res)j.res({ok:false,err:'empty'});return}
  vxDeliver(j,blob)}
function vxName(j,type){const c=j.clips[0],u=T(c.u),o=T(c.o),slug=s=>String(s||'').replace(/[^A-Za-z0-9]+/g,'').slice(0,12);
  const what=j.o.kind==='season'?`${c.season}-TopPlays`:j.o.kind==='clip'?`${slug(HL_KIND[c.k]||'Play')}`:'Highlights';
  return `GridironLive-${slug(u&&u.abbr)}${j.o.kind==='season'?'':'-'+slug(o&&o.abbr)}-${c.season}wk${c.wk}-${what}.${/mp4/.test(type)?'mp4':'webm'}`.replace(/-+/g,'-')}
/* deliver: the iOS shell (chunks → temp file → share sheet), or a download */
async function vxDeliver(j,blob){const name=vxName(j,blob.type),h=vxNative();
  if(h){j.stage='send';vxUI(j);let r=null;try{r=await vxSend(h,blob,name,p=>{j.sent=p;vxUI(j)})}catch(e){r={ok:false,detail:String(e&&e.message||e)}}
    vxClose(j);if(r&&r.ok)toast(/dismiss/.test(r.detail||'')?'Video ready · not shared':'Video saved');else toast('The video could not be handed to iOS');if(j.res)j.res(Object.assign({ok:!!(r&&r.ok),size:blob.size,name},r||{}));return}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);vxClose(j);toast('Video downloaded · '+name);if(j.res)j.res({ok:true,size:blob.size,name,download:true})}
/* the native path: begin, chunks with at most VXK.WIN unanswered, end; the shell answers each chunk and the end */
function vxSend(h,blob,name,prog){return new Promise((res,rej)=>{const id='v'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36),size=blob.size,CH=VXK.CHUNK,n=Math.max(1,Math.ceil(size/CH));
  const st={next:0,acked:0,fly:0,ended:false,over:false,t:0};VX.send=st;
  const fin=(ok,v)=>{if(st.over)return;st.over=true;clearTimeout(st.t);VX.send=null;window.__videoAck=null;window.__videoDone=null;if(!ok)try{h.postMessage({op:'cancel',id})}catch(e){}ok?res(v):rej(v)};
  const arm=()=>{clearTimeout(st.t);st.t=setTimeout(()=>fin(false,new Error('the app did not answer')),st.ended?600000:VXK.WAIT)};
  const b64=part=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>{const s=String(r.result||''),i=s.indexOf(',');ok(i>=0?s.slice(i+1):'')};r.onerror=()=>no(r.error);r.readAsDataURL(part)});
  const pump=async()=>{if(st.busy){st.again=true;return}st.busy=true;
    try{do{st.again=false;
      while(!st.over&&st.fly<VXK.WIN&&st.next<n){const seq=st.next++;st.fly++;let data='';try{data=await b64(blob.slice(seq*CH,Math.min(size,(seq+1)*CH)))}catch(e){return fin(false,e)}if(st.over)return;h.postMessage({op:'chunk',id,seq,data})}
      if(!st.over&&!st.ended&&st.acked===n){st.ended=true;arm();h.postMessage({op:'end',id,size,chunks:n})}}while(st.again&&!st.over)}
    catch(e){fin(false,e)}finally{st.busy=false}};
  window.__videoAck=(rid,seq,ok)=>{if(rid!==id||st.over)return;if(!ok)return fin(false,new Error('chunk '+seq+' refused'));st.fly--;st.acked++;if(prog)prog(st.acked/n);arm();pump()};
  window.__videoDone=(rid,r)=>{if(rid!==id)return;r=r||{};fin(true,{ok:r.ok!==false,detail:String(r.detail||'')})};
  try{h.postMessage({op:'begin',id,name,mime:blob.type,size,chunks:n})}catch(e){return fin(false,e)}arm();pump()})}

/* ---------- UI: the format sheet, the progress overlay, the lists ---------- */
function vxEsc(s){return esc(String(s==null?'':s))}
function vxAsk(clips,o){o=o||{};clips=(clips||[]).filter(c=>c&&c.f);if(!clips.length)return false;if(VX.job||VX.send){toast('A video is already being made');return false}
  if(HLP.on||!hlCanPlay()){toast('Finish the replay first');return false}
  const old=$('#vxAsk');if(old)old.remove();const many=clips.length>1,c=clips[0],ln=vxLines(c),dur=vxPlan(clips.slice(0,VXK.SEASON)).dur;
  let fmt=LG&&LG.settings&&VXF[LG.settings.vxFmt]?LG.settings.vxFmt:'land';const el=document.createElement('section');el.id='vxAsk';el.className='vxa';el.setAttribute('role','dialog');el.setAttribute('aria-label','Save video');
  const t=T(o.kind==='clip'||!many?c.team:LG.user)||T(c.u);el.style.setProperty('--vc',tvCol(t));el.style.setProperty('--vk',inkOn(tvCol(t)));
  el.innerHTML=`<div class="vxa-p"><div class="vxa-e">${many?'Save reel':'Save video'}</div>
    <b class="vxa-t">${vxEsc(many?(o.title||'Highlights')+' · '+Math.min(clips.length,VXK.SEASON)+' plays':String(c.ttl||'').replace(/^(GAME-WINNER|GO-AHEAD) · /,''))}</b>
    <span class="vxa-s">${vxEsc(many?clips.slice(0,3).map(x=>vxLines(x).k.toLowerCase()).join(', ')+(clips.length>3?'…':''):ln.cap)} · about ${vxClock(dur)}</span>
    <div class="vxa-f" role="radiogroup" aria-label="Video format">${Object.entries(VXF).map(([k,f])=>`<button type="button" role="radio" data-f="${k}" aria-checked="${k===fmt}"><i class="vxa-i ${k}" aria-hidden="true"></i><span><b>${f.lab}</b><small>${f.sub}</small></span></button>`).join('')}</div>
    <div class="vxa-b"><button class="btn" id="vxGo" type="button">${VXI.save}<span>Make the video</span></button><button class="btn ghost" id="vxNo" type="button">Cancel</button></div>
    <p class="vxa-n">Rendered in real time with the stadium sound: keep the game open. ${vxNative()?'The share sheet opens when it is done: Save Video, AirDrop, Messages.':'It downloads when it is done.'}</p></div>`;
  $('#app').appendChild(el);
  const sel=()=>el.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.f===fmt)));
  el.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{fmt=b.dataset.f;sel()});
  el.querySelector('#vxNo').onclick=()=>el.remove();el.addEventListener('click',e=>{if(e.target===el)el.remove()});
  el.querySelector('#vxGo').onclick=()=>{if(LG&&LG.settings)LG.settings.vxFmt=fmt;el.remove();if(typeof ac==='function')try{ac()}catch(e){}vxRun(clips,{fmt,kind:many?(o.kind==='season'?'season':'reel'):'clip',title:o.title})};
  return true}
function vxOverlay(j){const old=$('#vxRun');if(old)old.remove();const el=document.createElement('section');el.id='vxRun';el.className='vxr'+(j.H>j.W?' vert':'');el.setAttribute('role','dialog');el.setAttribute('aria-label','Making the highlight video');
  const t=j.team;el.style.setProperty('--vc',t?tvCol(t):'#444');
  el.innerHTML=`<header class="vxr-hd">${typeof netWM==='function'?netWM(j.net,'ss'):''}<b>Highlight video</b><span class="vxr-rec"><i></i>REC</span><button class="btn ghost sm" id="vxX" type="button">Cancel</button></header>
    <div class="vxr-pv"></div><footer class="vxr-ft"><div class="vxr-bar"><i></i></div><div class="vxr-st"><b id="vxSt">Getting ready…</b><span id="vxSub">${vxEsc(j.fmt.lab)} · ${vxEsc(j.fmt.sub)}</span></div></footer>`;
  el.querySelector('.vxr-pv').appendChild(j.cv);$('#app').appendChild(el);j.el=el;
  el.querySelector('#vxX').onclick=()=>{if(j.stage==='send'){const s=VX.send;if(s){s.over=true;clearTimeout(s.t);VX.send=null}try{const h=vxNative();if(h)h.postMessage({op:'cancel',id:''})}catch(e){}vxClose(j);if(j.res)j.res({ok:false,cancelled:true});return}
    j.cancel=true;if(j.live)vxStop(j,true)}}
function vxUI(j){const el=j.el;if(!el||!el.isConnected)return;const st=el.querySelector('#vxSt'),sub=el.querySelector('#vxSub'),bar=el.querySelector('.vxr-bar i');
  if(j.stage==='send'){const p=j.sent||0;st.textContent=`Handing it to iOS · ${Math.round(p*100)}%`;sub.textContent='The share sheet opens next: Save Video, AirDrop, Messages.';bar.style.width=(p*100).toFixed(1)+'%';el.classList.add('done');return}
  if(j.fin){st.textContent=j.cancel?'Stopping…':'Finishing the file…';el.classList.add('done');return}
  if(!j.live)return;st.textContent=`Rendering ${vxClock(j.T)} / ${vxClock(Math.ceil(j.dur))}`;sub.textContent=`${j.fmt.lab} · ${j.fmt.sub} · keep the game open`;bar.style.width=(j.T/j.dur*100).toFixed(1)+'%'}
function vxClose(j){if(VX.job===j)VX.job=null;if(j.el){j.el.remove();j.el=null}if(j.cv){j.cv.width=j.cv.height=1;j.cv=null;j.g=null}j.A=[];j.ltC=null;j.bugC=null;j.logo={}}
/* the app went to the background mid-render: the picture stops, so the video does too */
document.addEventListener('visibilitychange',()=>{const j=VX.job;if(document.hidden&&j&&j.live){j.err='The game left the screen';vxStop(j,true)}});

/* ---------- lists: post-game, Home, the clip sheet ---------- */
function vxRow(c,l,i){const ln=vxLines(c);return `<div class="vx-row"><span class="vx-w"><i>${vxEsc(ln.k.toLowerCase())}</i><b>${vxEsc(String(c.ttl||'').replace(/^(GAME-WINNER|GO-AHEAD) · /,''))}</b><small>${vxEsc(ln.cap)}</small></span>
  <button class="btn ghost sm vx-ic" type="button" data-vxw="${l}:${i}" aria-label="Watch">${VXI.play}</button><button class="btn ghost sm vx-sv" type="button" data-vxs="${l}:${i}" aria-label="Save video">${VXI.save}<span>Save video</span></button></div>`}
function vxPostHTML(){const L=VX.lists.post=hlGame().length?hlGame():HLC.list.slice();if(!L.length)return '';
  return `<div class="card vx-post"><div class="h2">Highlights</div><div class="vx-list">${L.map((c,i)=>vxRow(c,'post',i)).join('')}</div>
    <div class="btns">${L.length>1?`<button class="btn sm" type="button" data-vx="post:watch">${VXI.play}<span>Watch all</span></button><button class="btn ghost sm" type="button" data-vx="post:reel">${VXI.save}<span>Save reel</span></button>`:''}</div></div>`}
function vxHomeHTML(){if(!LG||typeof hlStore!=='function')return '';let d;try{d=hlStore()}catch(e){return ''}const gm=hlGame(),top=hlTop();if(!gm.length&&!top.length)return '';
  VX.lists.game=vxReel('game');VX.lists.season=vxReel('season');const c=gm[0],o=c&&T(c.u===LG.user?c.o:c.u),seen=new Set(),all=[...gm,...top].filter(x=>!seen.has(x.id)&&seen.add(x.id));VX.lists.all=all;
  const row=(l,em,b,n)=>`<div class="vxc-r"><div class="vxc-w"><em>${em}</em><b>${b}</b><small>${n} play${n===1?'':'s'}</small></div><div class="btns"><button class="btn sm" type="button" data-vx="${l}:watch">${VXI.play}<span>Watch</span></button><button class="btn ghost sm" type="button" data-vx="${l}:reel">${VXI.save}<span>${n>1?'Save reel':'Save video'}</span></button></div></div>`;
  return `<div class="card vx-card"><div class="vxc-h"><b>Highlights</b><span class="note">Watch them, or save them as a video to keep or send</span></div>
    ${gm.length?row('game','Last game',`${vxEsc(c.wl||'')} ${c.uh||c.nt?'vs':'at'} ${vxEsc(o?o.city:'')}`,VX.lists.game.length):''}${top.length?row('season',`${vxEsc(String(LG.season))} season`,'Top plays',VX.lists.season.length):''}
    <button class="btn ghost sm vxc-all" type="button" data-vx="all:list">Every clip (${all.length})</button></div>`}
function vxListSheet(){const L=VX.lists.all||[];const old=$('#vxList');if(old)old.remove();const el=document.createElement('section');el.id='vxList';el.className='vxa';el.setAttribute('role','dialog');el.setAttribute('aria-label','Highlight clips');
  el.innerHTML=`<div class="vxa-p wide"><div class="vxa-h"><div class="vxa-e">Highlights</div><button class="btn ghost sm" id="vxLx" type="button">Close</button></div><div class="vx-list">${L.map((c,i)=>vxRow(c,'all',i)).join('')}</div></div>`;
  $('#app').appendChild(el);el.querySelector('#vxLx').onclick=()=>el.remove();el.addEventListener('click',e=>{if(e.target===el)el.remove()})}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-vx],[data-vxw],[data-vxs]');if(!b||!LG)return;if(typeof ac==='function')try{ac()}catch(_){}
  const [l,a]=(b.dataset.vx||b.dataset.vxw||b.dataset.vxs).split(':'),L=VX.lists[l]||[],title=l==='season'?`${LG.season} season`:l==='post'||l==='game'?'Game highlights':'Highlights';
  if(b.dataset.vxw!=null){const c=L[+a];if(!c)return;const sh=$('#vxList');if(sh)sh.remove();hlPlay([c],{title:'Highlight'});return}
  if(b.dataset.vxs!=null){const c=L[+a];if(c)vxAsk([c],{kind:'clip',title:'Highlight'});return}
  if(a==='list')return vxListSheet();
  const reel=l==='post'?L.slice(0,VXK.GAME).sort((x,y)=>vxSeq(x)-vxSeq(y)):L;
  if(a==='watch')hlPlay(reel,{title});else if(a==='reel')vxAsk(reel,{kind:l==='season'?'season':'reel',title})});
/* Home gets the card under the studio's; the post-game screen gets the game's list under the final score */
if(typeof hubHome==='function'&&!hubHome.vx){const h0=hubHome;hubHome=function(){const h=h0.apply(this,arguments);let c='';try{c=vxHomeHTML()}catch(e){console.warn('video card',e)}if(!c)return h;
  const i=h.indexOf('<div class="grid2"><div class="card sp">');return i>=0?h.slice(0,i)+c+h.slice(i):h+c};hubHome.vx=1}
if(typeof gameOver==='function'&&!gameOver.vx){const o0=gameOver;gameOver=function(){const was=S.phase,r=o0.apply(this,arguments);
  try{if(was!=='over'){const b=$('#postBody'),hero=b&&b.querySelector('.card.hero:not(.trophy)'),h=vxPostHTML();if(h&&hero)hero.insertAdjacentHTML('afterend',h)}}catch(e){console.warn('video post card',e)}return r};gameOver.vx=1}
