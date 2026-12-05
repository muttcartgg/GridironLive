/* =========================================================
   07b · Fight songs (v7): a brass-band synth, the user's team sounds (v9) and the fight-songs file.
   File (docs/PACKS.md): {"format":"gridiron-live-fight-songs","version":1,"songs":[{team,school,espnId,title,year,
     composer,pd,band,bandNick,alt:{title,year,composer,pd},melody:{song,tempo,meter,pickup,key,notes:[[midi,beats]…]}}]} on its own,
     or as "fightSongs" inside a roster pack. Imported through Settings › Rosters & data (02c calls fsList/fsPreview/fsSave).
   No real music ships with the app: melodies come only from the imported file, and the game plays a melody only for a
   song the file marks public domain ("pd"). Any other song plays from the user's own sound (Settings › Fight songs › Team
   sounds, below) or, with neither, an ORIGINAL generic march written for this game.
   When it plays: the scoring team's song after a touchdown (fx td), a short intro of the host's song at the opening
   kickoff (fx kickoff), the winner's song at the final whistle (fx final). Respects `muted` and LG.settings.fightSongs.
   The band (v8): an entry's "band" (and optional "bandNick") names the school's marching band; fsBand gives it, or generic
   text from the game's own team data ("<School> Marching Band") when the file has none. Shown in the broadcast chip when the
   band strikes up (touchdown, opening kickoff), the halftime show (08y-band), the entrance (08y-entrance), the team page
   (04) and the Settings › Fight songs list.
   ========================================================= */
const FS_KEY='gl.fs',FS_AUD='gl.fsa.';
const FS={lib:null,ver:0,mapL:null,mapV:-1,map:null,cur:null,seq:0};
const fsList=pk=>{if(!pk||typeof pk!=='object'||Array.isArray(pk))return null;const l=pk.format==='gridiron-live-fight-songs'?pk.songs:pk.fightSongs;return Array.isArray(l)&&l.length?l:null};
const fsIsFile=pk=>!!(fsList(pk)&&!(Array.isArray(pk.teams)&&pk.teams.length)&&!(Array.isArray(pk.players)&&pk.players.length)&&!(typeof stdList==='function'&&stdList(pk)));
const fsStr=(v,n)=>v==null||v===''?undefined:String(v).slice(0,n);
const fsTxt=(v,n)=>typeof v==='string'&&v.trim()?v.replace(/\s+/g,' ').trim().slice(0,n):undefined;   // a plain one-line string, or nothing
const fsMeta=e=>e&&typeof e==='object'&&e.title?{title:fsStr(e.title,70),year:parseInt(e.year)>1800?parseInt(e.year):undefined,composer:fsStr(e.composer,120),pd:e.pd===true}:null;
/* a melody is kept only for a song marked public domain; notes are clamped to sane values */
function fsMel(m,e,alt){
  if(!m||typeof m!=='object'||!Array.isArray(m.notes))return null;const of=alt&&alt.title===m.song?alt:e;if(!of||of.pd!==true)return null;
  const notes=m.notes.slice(0,800).filter(n=>Array.isArray(n)&&n.length>=2).map(([p,b])=>[clamp(parseInt(p)||0,0,108),clamp(+b||.5,.0625,16)]);if(notes.length<4)return null;
  return {song:fsStr(m.song,70)||of.title,tempo:clamp(+m.tempo||120,40,280),meter:m.meter==='4/4'||m.meter==='3/4'?m.meter:'2/4',pickup:clamp(+m.pickup||0,0,4),key:fsStr(m.key,3)||'C',notes};
}
function fsClean(list){return (list||[]).filter(e=>e&&typeof e==='object'&&(e.team||e.abbr||e.school||e.espnId)).slice(0,400).map(e=>{const m=fsMeta(e)||{title:'Fight song',pd:false},alt=fsMeta(e.alt);
  const o={team:fsStr(e.team||e.abbr,8),school:fsStr(e.school,40),espnId:e.espnId!=null?String(e.espnId).slice(0,14):undefined,...m};if(alt)o.alt=alt;const mel=fsMel(e.melody,m,alt);if(mel)o.melody=mel;
  const band=fsTxt(e.band,80),nick=fsTxt(e.bandNick,80);if(band)o.band=band;if(nick)o.bandNick=nick;   // older files have neither: fsBand falls back
  return o})}
function fsLib(){if(FS.lib)return FS.lib;try{const raw=KV.get(FS_KEY);const l=raw?JSON.parse(raw):null;FS.lib=Array.isArray(l)?l:[]}catch(e){console.error(e);FS.lib=[]}return FS.lib}
/* the song library is kept on this device for every dynasty (it is small: about 30 KB) */
function fsSave(list){const c=fsClean(list);KV.set(FS_KEY,JSON.stringify(c));FS.lib=c;FS.ver++;return c.length}
function fsClear(){KV.set(FS_KEY,null);FS.lib=[];FS.ver++}
const fsMatch=(L,list)=>packMatch(L,{teams:list.map(e=>({...e,abbr:e.abbr||e.team}))});
/* L: the league (LG by default; the new-dynasty screen passes SETUP.L) */
function fsFor(t,L){
  L=L||(typeof LG!=='undefined'?LG:null);if(!t||!L||!Array.isArray(L.teams))return null;const lib=fsLib();if(!lib.length)return null;
  if(FS.mapL!==L||FS.mapV!==FS.ver||!FS.map){FS.map=new Map();try{for(const [x,e] of fsMatch(L,lib).pairs)FS.map.set(x.id,e)}catch(err){console.error(err)}FS.mapL=L;FS.mapV=FS.ver}
  return FS.map.get(t.id)||null;
}
/* the school's marching band: {name, nick, real}; real is false when the name is the generic fallback */
function fsBand(t,L){const e=fsFor(t,L),c=t?String(t.city||t.abbr||'').trim():'';return {name:(e&&e.band)||(c?c+' Marching Band':'The band'),nick:(e&&e.bandNick)||'',real:!!(e&&e.band)}}
const fsBandText=(t,L)=>{const b=fsBand(t,L);return b.name+(b.nick?` · “${b.nick}”`:'')};
function fsPreview(L,pk){const l=fsList(pk);if(!l)return null;const c=fsClean(l),m=fsMatch(L,c);return {teams:m.pairs.length,total:c.length,mel:m.pairs.filter(([,e])=>e.melody).length,band:m.pairs.filter(([,e])=>e.band).length,miss:m.miss}}
const fsKpi=p=>p&&p.fs?`<div><em>Fight songs</em><b>${p.fs.teams}<small>/${p.fs.total}</small></b></div>`:'';
function fsPrevHTML(p){const f=p.fs;return `<div class="ri-prev"><div class="kpis">${fsKpi(p)}<div><em>With a melody</em><b>${f.mel}</b></div>${f.band?`<div><em>Band names</em><b>${f.band}</b></div>`:''}</div>
  <p class="note">Fight-song titles for each school${f.band?' and the name of its marching band':''}. Public-domain songs (published before 1929) come with a melody the band plays; for any other song, add your own recording in Settings › Graphics &amp; sound › Team songs. Kept on this device for every dynasty.</p>
  ${f.miss.length?`<p class="note">Not in this league (skipped): ${esc(f.miss.slice(0,8).join(', '))}${f.miss.length>8?` and ${f.miss.length-8} more`:''}</p>`:''}</div>`}
/* the old single recording per team (v7: a data: URL under 600 KB at gl.fsa.<team>); sxMigrate moves it into team sounds */
const fsKey=t=>FS_AUD+(t.espnId?'e'+t.espnId:'a'+String(t.abbr||t.id).toUpperCase());
const fsHasAudio=t=>!!t&&sxClips(t,'fight').length>0;   // the user's own fight song (team sounds)
const fsOn=()=>typeof LG!=='undefined'&&LG&&LG.settings&&LG.settings.fightSongs!==false;
/* the old one-shot riff (sfx 'fight') steps aside while fight songs are on: the fx listeners below play the real thing */
const fsTakesFight=()=>fsOn();
function fsSongName(t){const e=fsFor(t);if(fsHasAudio(t))return (e&&e.title)||sxClips(t,'fight')[0].name||'Fight song';if(e&&e.melody)return e.melody.song;return e?e.title:''}

/* ---------- player ---------- */
const FS_LEN={intro:8,td:20,win:25,preview:25};
function fsStop(fade){const c=FS.cur;FS.cur=null;if(!c)return;clearInterval(c.timer);try{const t=AC.currentTime;c.bus.gain.cancelScheduledValues(t);c.bus.gain.setValueAtTime(Math.max(.0001,c.bus.gain.value),t);c.bus.gain.exponentialRampToValueAtTime(.0001,t+(fade||.4))}catch(e){}
  setTimeout(()=>{try{c.src.forEach(s=>{try{s.stop()}catch(_){}});c.bus.disconnect()}catch(e){}},((fade||.4)+.1)*1000)}
function fsBus(level){const g=AC.createGain(),cp=AC.createDynamicsCompressor();cp.threshold.value=-14;cp.ratio.value=4;g.gain.value=level;g.connect(cp).connect(MIX?MIX.mu:AC.destination);return g}   // the Music bus (07 mixer)
/* t: team; mode intro|td|win|preview; opts {visitor} → true when something started. The team's own fight song (one of its
   Fight song sounds, at random) comes first; a sound that cannot be read falls back to the band. */
function fsPlay(t,mode,opts){
  if(!t||!AC||muted||(!fsOn()&&mode!=='preview'))return false;opts=opts||{};
  const own=sxPick(t,'fight');if(own)return fsClip(t,own,{visitor:opts.visitor,mode,len:mode==='intro'?FS_LEN.intro:mode==='preview'?600:SX_ML[mode==='win'?'victory':'fight'][3],fallback:()=>fsMarch(t,mode,opts)});
  return fsMarch(t,mode,opts);
}
/* the band: the public-domain melody from the file, else the original march */
function fsMarch(t,mode,opts){opts=opts||{};
  const vol=opts.visitor?.55:1   /* level: Settings → Music volume (07 mixer; an old Band volume setting carries over, 07 volOf) */,bus=fsBus(.0001),c={bus,src:[],timer:0,team:t,mode,id:++FS.seq,t0:AC.currentTime+.06,len:FS_LEN[mode]||20};
  fsStop(.25);FS.cur=c;bus.gain.setValueAtTime(.0001,AC.currentTime);bus.gain.exponentialRampToValueAtTime(Math.min(1.6,.9*vol),AC.currentTime+.08);
  const e=fsFor(t);c.kind=e&&e.melody?'synth':'generic';c.song=e&&e.melody?e.melody.song:(e&&e.title)||'Fight song';
  fsSynth(c,e&&e.melody?e.melody:fsGeneric(t),mode);return true;
}
/* an ORIGINAL generic march (written for this game, not any school's song): key and tempo vary by team */
const FS_GEN=[[67,.5],[72,.5],[76,1],[74,.5],[72,.5],[69,1],[67,.5],[69,.5],[71,.5],[72,.5],[74,2],[76,.5],[74,.5],[72,1],[69,.5],[71,.5],[72,1],[74,.5],[71,.5],[67,.5],[71,.5],[72,2],
  [72,.5],[76,.5],[79,1],[77,.5],[76,.5],[74,1],[72,.5],[74,.5],[76,.5],[77,.5],[79,2],[81,.5],[79,.5],[77,.5],[76,.5],[74,1],[67,1],[72,.5],[74,.5],[76,.5],[74,.5],[72,2]];
function fsGeneric(t){const h=(t&&(t.id|0))||0;return {song:'Fight song',tempo:184+(h%4)*8,meter:'2/4',pickup:0,key:'C',tr:[-2,0,3,-4][h%4],notes:FS_GEN}}
/* chord per half bar (4/4) or bar (2/4) from the melody: I, IV, V, vi, ii of the song's key; the last one is I */
function fsChords(mel,tonic){
  const per=mel.meter==='4/4'?2:mel.meter==='3/4'?3:2,C=[[0,[0,4,7]],[7,[7,11,2,5]],[5,[5,9,0]],[9,[9,0,4]],[2,[2,5,9]]],out=[];let t=-(mel.pickup||0);
  const spans={};for(const [p,b] of mel.notes){const s=Math.floor(Math.max(0,t)/per);if(p)(spans[s]=spans[s]||[]).push([(p-tonic+120)%12,b,t>=0&&Math.abs(t-s*per)<.01]);t+=b}
  const n=Math.ceil(Math.max(0,t)/per);for(let s=0;s<n;s++){const L=spans[s]||[];let best=out.length?out[out.length-1]:0,bs=-1;
    C.forEach(([r,tones],i)=>{let sc=-i*.05;for(const [pc,b,down] of L)if(tones.includes(pc))sc+=b+(down?1:0);if(sc>bs){bs=sc;best=r}});out.push(L.length?best:out.length?out[out.length-1]:0)}
  if(out.length)out[out.length-1]=0;return {per,roots:out};
}
const FS_TONIC={C:0,'C#':1,Db:1,D:2,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};
function fsSynth(c,mel,mode){
  const spb=60/mel.tempo,tr=mel.tr||0,tonic=((FS_TONIC[mel.key]!=null?FS_TONIC[mel.key]:0)+tr+120)%12,len=c.len,ev=[];
  /* melody events (beats from the first bar line; the pickup starts before it) */
  let b=-(mel.pickup||0);for(const [p,d] of mel.notes){if(p)ev.push({k:'m',b,d,p:p+tr});b+=d}
  const total=b,ch=fsChords(mel,tonic);
  for(let s=0;s<ch.roots.length;s++){const r=ch.roots[s],b0=s*ch.per;if(b0>=total)break;let bass=36+((tonic+r)%12);if(bass>45)bass-=12;
    ev.push({k:'tuba',b:b0,d:Math.min(1,ch.per)*.85,p:bass});ev.push({k:'tuba',b:b0+(ch.per>=2?ch.per/2:.5),d:.8,p:bass+7});
    for(let q=0;q<ch.per;q++){ev.push({k:q%2?'snare':'kick',b:b0+q,acc:q===0});ev.push({k:'snare',b:b0+q+.5,soft:true});
      /* "pah" chords on the off-beats (horns) */ev.push({k:'pah',b:b0+q+.5,p:[r,(r+4+(r===7?0:0)+(r===9||r===2?-1:0))%12,(r+7)%12].map(x=>60+((tonic+x)%12))})}
    if(s%8===7)for(let i=0;i<4;i++)ev.push({k:'snare',b:b0+ch.per-1+i*.25,roll:true})}
  ev.push({k:'crash',b:0});ev.push({k:'crash',b:Math.max(0,total-((mel.notes[mel.notes.length-1]||[0,1])[1]))});
  /* the intro is the opening phrase only */
  const lim=Math.min(len/spb,mode==='intro'?Math.min(total,16):total);ev.sort((a,b)=>a.b-b.b);
  const t0=c.t0+(mel.pickup||0)*spb,endT=t0+lim*spb;let i=0;c.endT=endT;
  const tick=()=>{if(FS.cur!==c)return clearInterval(c.timer);if(muted){fsStop(.2);return}const now=AC.currentTime;
    while(i<ev.length&&t0+ev[i].b*spb<now+.45){const e=ev[i++],at=t0+e.b*spb;if(at<now-.05||e.b>=lim)continue;try{fsVoice(c,e,Math.max(at,now),spb)}catch(err){}}
    if(i>=ev.length||t0+ev[Math.min(i,ev.length-1)].b*spb>=endT){if(now>endT+.6){fsStop(.3)}else if(!c.fading&&lim<total){c.fading=1;try{c.bus.gain.setValueAtTime(c.bus.gain.value,Math.max(now,endT-1.2));c.bus.gain.exponentialRampToValueAtTime(.0001,endT+.3)}catch(_){}}}};
  tick();c.timer=setInterval(tick,120);
}
const fsHz=m=>440*Math.pow(2,(m-69)/12);
/* brass: two detuned saws through a low-pass whose cutoff blooms on the attack; tuba: triangle; drums from the noise buffer */
function fsVoice(c,e,at,spb){
  const A=AC,add=s=>{c.src.push(s);if(c.src.length>400)c.src.splice(0,200)};
  if(e.k==='m'||e.k==='pah'||e.k==='tuba'){
    const ps=e.k==='pah'?e.p:[e.p],d=e.k==='pah'?spb*.32:Math.max(.08,e.d*spb*(e.d<=.5?.78:.9)),g=A.createGain(),f=A.createBiquadFilter();f.type='lowpass';
    const peak=e.k==='m'?.11:e.k==='pah'?.035:.13;f.frequency.setValueAtTime(e.k==='tuba'?300:500,at);f.frequency.exponentialRampToValueAtTime(e.k==='tuba'?700:e.k==='m'?3200:1600,at+.04);f.frequency.exponentialRampToValueAtTime(e.k==='tuba'?450:1800,at+Math.max(.06,d*.7));f.Q.value=1.4;
    g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(peak,at+.025);g.gain.setValueAtTime(peak*.8,at+Math.max(.03,d-.04));g.gain.exponentialRampToValueAtTime(.0001,at+d+.06);f.connect(g).connect(c.bus);
    for(const p of ps){const n=e.k==='m'?[-7,6]:[0];for(const dt of n){const o=A.createOscillator();o.type=e.k==='tuba'?'triangle':'sawtooth';o.frequency.value=fsHz(p);o.detune.value=dt;o.connect(f);o.start(at);o.stop(at+d+.1);add(o)}
      if(e.k==='m'){const o=A.createOscillator(),og=A.createGain();o.type='sawtooth';o.frequency.value=fsHz(p-12);og.gain.value=.45;o.connect(og).connect(f);o.start(at);o.stop(at+d+.1);add(o)}}
    return}
  if(!NB)return;const s=A.createBufferSource(),f=A.createBiquadFilter(),g=A.createGain();s.buffer=NB;let dur=.12,gain=.12;
  if(e.k==='kick'){f.type='lowpass';f.frequency.value=160;dur=.22;gain=e.acc?.5:.36;const o=A.createOscillator(),og=A.createGain();o.frequency.setValueAtTime(90,at);o.frequency.exponentialRampToValueAtTime(45,at+.18);og.gain.setValueAtTime(.0001,at);og.gain.exponentialRampToValueAtTime(e.acc?.32:.22,at+.006);og.gain.exponentialRampToValueAtTime(.0001,at+.24);o.connect(og).connect(c.bus);o.start(at);o.stop(at+.26);add(o)}
  else if(e.k==='snare'){f.type='bandpass';f.frequency.value=1900;f.Q.value=.8;dur=e.roll?.07:.1;gain=e.soft?.045:e.roll?.07:.11}
  else{f.type='highpass';f.frequency.value=5200;dur=1.3;gain=.07}
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(gain,at+.004);g.gain.exponentialRampToValueAtTime(.0001,at+dur);s.connect(f).connect(g).connect(c.bus);s.start(at,Math.random()*1.5);s.stop(at+dur+.02);add(s);
}

/* ---------- team sounds (v9): the user's own clips per team and moment ----------
   Settings › Fight songs › Team sounds: any audio the Files picker offers (MP3, M4A/AAC, WAV, AIFF/CAF when the device
   decodes it), up to 8 MB a sound and 150 MB in all. Each sound belongs to one moment (SX_M); several in a moment play at
   random, and a moment without one keeps the old sound (the fight song: the public-domain melody, else the original march;
   the halftime show: the drumline cadence; breaks and the entrance: the drumline; the rest: crowd only). A sound has a name,
   a trim (s..e seconds, e 0 = the end), a volume and fades; the moment's length (SX_M) caps it with a short fade.
   On this device only, never in a save: the index is KV gl.fsx {v,teams:{<key>:{name,clips:[{id,m,name,mime,n,b,bytes,dur,
   s,e,vol,fi,fo,at}]}}} (key: e<espnId> or a<ABBR>, like the old recordings) and each sound's file is base64 in 400 KB
   pieces at gl.fsa.<key>.<id>.<n> (KV.setCold: on iOS lazy shell keys, fetched with KV.need when the sound plays). */
const SX_KEY='gl.fsx',SX_CH=400000,SX_MAX=8*1048576,SX_CAP=150*1048576,SX_ACCEPT='audio/*,.mp3,.m4a,.aac,.wav,.caf,.aif,.aiff,.aifc';
const SX_M=[['fight','Fight song','After a touchdown',30],['entrance','Entrance','The team runs out · the opening kickoff',25],['victory','Victory','The final whistle, when they win',45],
  ['fg','Field goal / PAT','A kick is good',10],['stop','Defensive stop','A sack, a turnover, a 4th-down stop',10],['third','Third down','Their defense on the field at home',12],
  ['half','Halftime band','The halftime show',20],['rivalry','Rivalry win','A rivalry or trophy game won',45],['timeout','Timeout / break','Timeouts, quarter breaks, the two-minute warning',20]];
const SX_ML=Object.fromEntries(SX_M.map(m=>[m[0],m]));
const SX={idx:null,ready:null,dec:new Map(),peaks:new Map(),log:[]};
const sxTK=t=>t.espnId?'e'+t.espnId:'a'+String(t.abbr||t.id).toUpperCase();
const sxCK=(k,id,i)=>`gl.fsa.${k}.${id}.${i}`;
const sxMB=n=>(n/1048576).toFixed(n<9.95*1048576?1:0)+' MB';
const sxClock=x=>{x=Math.max(0,+x||0);const m=Math.floor(x/60),r=x-m*60;return m+':'+(r<10?'0':'')+r.toFixed(1)};
function sxIdx(){if(SX.idx)return SX.idx;let o=null;const rd=KV.ready(SX_KEY);if(rd)try{o=JSON.parse(KV.get(SX_KEY)||'null')}catch(e){console.error(e)}
  if(!o||typeof o!=='object'||!o.teams||typeof o.teams!=='object')o={v:1,teams:{}};if(rd)SX.idx=o;return o}
function sxSave(){const ix=SX.idx;if(!ix)return;for(const k of Object.keys(ix.teams))if(!(ix.teams[k].clips||[]).length)delete ix.teams[k];KV.set(SX_KEY,JSON.stringify(ix))}
/* the team's entry ({k,e}); a sound saved under the abbreviation before the team had an ESPN id still counts */
function sxTeam(t,make){if(!t)return null;const ix=sxIdx(),k=sxTK(t),a='a'+String(t.abbr||t.id).toUpperCase();
  if(ix.teams[k])return {k,e:ix.teams[k]};if(ix.teams[a])return {k:a,e:ix.teams[a]};if(!make)return null;return {k,e:ix.teams[k]={name:String(t.city||t.abbr||''),clips:[]}}}
const sxAll=t=>{const r=sxTeam(t);return r&&Array.isArray(r.e.clips)?r.e.clips:[]};
const sxClips=(t,m)=>sxAll(t).filter(c=>c.m===m);
const sxPick=(t,m)=>{const l=sxClips(t,m);return l.length?l[(Math.random()*l.length)|0]:null};
const sxLen=c=>{const d=+c.dur||0,s=+c.s||0,e=c.e>s?Math.min(+c.e,d||+c.e):d;return Math.max(0,e-s)};
function sxUsed(){let b=0,n=0,teams=0;for(const e of Object.values(sxIdx().teams)){const l=e.clips||[];if(l.length)teams++;for(const c of l){b+=c.b||0;n++}}return {b,n,teams}}
/* storage: the pieces of one sound; 0 (and nothing left behind) when the device is full */
function sxPut(k,id,b64){const n=Math.max(1,Math.ceil(b64.length/SX_CH));for(let i=0;i<n;i++)if(!KV.setCold(sxCK(k,id,i),b64.slice(i*SX_CH,(i+1)*SX_CH))){for(let j=0;j<=i;j++)KV.setCold(sxCK(k,id,j),null);return 0}return n}
function sxWipe(k,c){for(let i=0;i<(c.n||0);i++)KV.setCold(sxCK(k,c.id,i),null);SX.dec.delete(c.id);SX.peaks.delete(c.id)}
async function sxData(k,c){const ks=[...Array(c.n||0)].map((_,i)=>sxCK(k,c.id,i));await KV.need(ks);const s=ks.map(x=>KV.get(x)||'').join('');ks.forEach(x=>KV.drop(x));
  if(!s||s.length!==c.b)throw new Error('sound data missing');return s}
let SX_OFF=null;
function sxCtx(){if(typeof AC!=='undefined'&&AC)return AC;if(!SX_OFF){const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(O)try{SX_OFF=new O(2,22050,44100)}catch(e){}}return SX_OFF}
function sxDecode(b64){return new Promise((res,rej)=>{const ctx=sxCtx();if(!ctx)return rej(new Error('no audio'));let a;try{const bin=atob(b64);a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i)}catch(e){return rej(e)}
  let done=0;const ok=b=>{if(!done){done=1;res(b)}},no=e=>{if(!done){done=1;rej(e||new Error('decode'))}};try{const p=ctx.decodeAudioData(a.buffer,ok,no);if(p&&p.then)p.then(ok,no)}catch(e){no(e)}})}
/* decoded sounds stay in memory up to about 12 M samples (least recently played go first) */
function sxKeep(id,b){const sz=b.length*b.numberOfChannels;if(sz>12e6)return;SX.dec.delete(id);SX.dec.set(id,b);let tot=0;for(const x of SX.dec.values())tot+=x.length*x.numberOfChannels;
  for(const [k,x] of SX.dec){if(tot<=12e6)break;if(k===id)continue;SX.dec.delete(k);tot-=x.length*x.numberOfChannels}}
async function sxBuf(t,c){const h=SX.dec.get(c.id);if(h){sxKeep(c.id,h);return h}const r=sxTeam(t);if(!r)throw new Error('no team');const b=await sxDecode(await sxData(r.k,c));
  if(Math.abs((+c.dur||0)-b.duration)>.05){c.dur=+b.duration.toFixed(2);sxSave()}sxKeep(c.id,b);return b}
function sxPeaks(b,n){const out=new Float32Array(n),ch=[...Array(b.numberOfChannels)].map((_,i)=>b.getChannelData(i)),L=b.length,step=L/n;
  for(let i=0;i<n;i++){let m=0;const a=Math.floor(i*step),z=Math.min(L,Math.floor((i+1)*step)),st=Math.max(1,((z-a)/96)|0);for(const d of ch)for(let j=a;j<z;j+=st){const v=Math.abs(d[j]);if(v>m)m=v}out[i]=m}return out}
const sxId=()=>Date.now().toString(36).slice(-5)+Math.random().toString(36).slice(2,5);
const sxName=f=>String(f||'').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim().slice(0,40)||'My sound';
/* imports a file into the team's moment (old: the sound it replaces, keeping its name, moment, volume and fades) → the sound */
async function sxImport(t,m,file,old){
  if(!t||!file)throw new Error('No file');if(file.size>SX_MAX)throw new Error(`That file is ${sxMB(file.size)}: a sound can be up to 8 MB`);
  const url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result||''));r.onerror=()=>rej(new Error('Could not read that file'));r.readAsDataURL(file)});
  const i=url.indexOf(',');if(i<0||!url.startsWith('data:'))throw new Error('Could not read that file');const b64=url.slice(i+1),mime=(url.slice(5,i).split(';')[0]||file.type||'audio/mpeg').slice(0,40);
  let buf;try{buf=await sxDecode(b64)}catch(e){throw new Error('This device can’t play that file: try MP3, M4A or WAV')}
  const used=sxUsed().b-(old?old.b||0:0);if(used+b64.length>SX_CAP)throw new Error(`Not enough room: ${sxMB(Math.max(0,SX_CAP-used))} left of ${sxMB(SX_CAP)}`);
  const r=sxTeam(t,true),id=sxId(),n=sxPut(r.k,id,b64);if(!n)throw new Error('This device is out of room for sounds');
  const c={id,m:old?old.m:m,name:old?old.name:sxName(file.name),mime,n,b:b64.length,bytes:file.size,dur:+buf.duration.toFixed(2),s:0,e:0,vol:old?old.vol:1,fi:old?old.fi:0,fo:old?old.fo:0,at:Date.now()};
  const L=r.e.clips,j=old?L.findIndex(x=>x.id===old.id):-1;if(old)sxWipe(r.k,old);if(j>=0)L[j]=c;else L.push(c);
  SX.peaks.set(id,sxPeaks(buf,240));sxKeep(id,buf);sxSave();return c}
function sxRemove(t,c){const r=sxTeam(t);if(!r||!c)return;if(FS.cur&&FS.cur.clip===c.id)fsStop(.2);sxWipe(r.k,c);r.e.clips=r.e.clips.filter(x=>x.id!==c.id);sxSave()}
/* the old single recordings (gl.fsa.e<id> / gl.fsa.a<ABBR>, a data: URL) become the team's first Fight song sound */
async function sxMigrate(){const rx=/^gl\.fsa\.([ea][^.]+)$/,ks=new Set([...KV.lazy].filter(k=>rx.test(k)));
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(rx.test(k))ks.add(k)}}catch(e){}try{for(const k of Object.keys(window.__NATIVE_KV__||{}))if(rx.test(k))ks.add(k)}catch(e){}
  if(!ks.size||!KV.ready(SX_KEY))return 0;await KV.need([...ks]);const ix=sxIdx();let n=0;
  for(const k of ks){if(KV.lazy.has(k))continue;   // not read (the shell did not answer): try again next launch
    const u=KV.get(k)||'',tk=k.match(rx)[1],i=u.indexOf(',');let ok=!u;
    if(u.startsWith('data:')&&i>0){const b64=u.slice(i+1),id=sxId(),c=b64?sxPut(tk,id,b64):0;
      if(c){const e=ix.teams[tk]||(ix.teams[tk]={name:tk.slice(1),clips:[]});e.clips.push({id,m:'fight',name:'My recording',mime:(u.slice(5,i).split(';')[0]||'audio/mpeg').slice(0,40),n:c,b:b64.length,bytes:Math.round(b64.length*.75),dur:0,s:0,e:0,vol:1,fi:0,fo:0,at:Date.now()});n++;ok=true}}
    else ok=true;   // not a recording: nothing to keep
    if(ok)KV.set(k,null)}
  if(n)sxSave();return n}
function sxLoad(){if(!SX.ready)SX.ready=KV.need([SX_KEY]).then(()=>{SX.idx=null;sxIdx();return sxMigrate()}).catch(e=>{console.warn('team sounds',e);SX.idx=SX.idx||{v:1,teams:{}}});return SX.ready}
sxLoad();
/* one sound through the music bus like the band (FS.cur): trimmed, at its volume, faded in and out, capped at opts.len */
function fsClip(t,clip,opts){opts=opts||{};if(!t||!clip||typeof AC==='undefined'||!AC||muted)return false;
  const vol=opts.visitor?.55:1,bus=fsBus(.0001),c={bus,src:[],timer:0,team:t,mode:opts.mode||clip.m,moment:clip.m,clip:clip.id,kind:'custom',id:++FS.seq,t0:AC.currentTime+.06,len:opts.len||(SX_ML[clip.m]||[0,0,0,20])[3]};
  fsStop(.25);FS.cur=c;bus.gain.setValueAtTime(.0001,AC.currentTime);bus.gain.exponentialRampToValueAtTime(Math.min(1.6,.9*vol),AC.currentTime+.08);
  SX.log.push({team:t.abbr,m:clip.m,mode:c.mode,clip:clip.id});if(SX.log.length>40)SX.log.shift();
  sxBuf(t,clip).then(b=>{if(FS.cur===c)sxGo(c,b,clip)}).catch(e=>{console.warn('team sound',e);if(FS.cur!==c)return;if(opts.fallback)opts.fallback();else fsStop(.2)});return true}
function sxGo(c,b,clip){const now=AC.currentTime,t0=Math.max(c.t0,now+.03),s0=clamp(+clip.s||0,0,Math.max(0,b.duration-.05)),e0=clip.e>s0?Math.min(+clip.e,b.duration):b.duration;
  const full=Math.max(.05,e0-s0),dur=Math.min(full,c.len),cut=dur<full-.01,v=clamp(clip.vol==null?1:+clip.vol,0,2),fi=Math.min(+clip.fi||0,dur/2),fo=Math.max(Math.min(+clip.fo||0,dur/2),cut?Math.min(1.2,dur/2):0);
  const s=AC.createBufferSource(),g=AC.createGain();s.buffer=b;s.connect(g).connect(c.bus);
  g.gain.setValueAtTime(fi>0?0:v,t0);if(fi>0)g.gain.linearRampToValueAtTime(v,t0+fi);if(fo>0){g.gain.setValueAtTime(v,t0+dur-fo);g.gain.linearRampToValueAtTime(0,t0+dur)}
  s.start(t0,s0,dur+.02);c.src.push(s);c.t0=t0;c.s0=s0;c.endT=t0+dur;
  c.timer=setInterval(()=>{if(FS.cur!==c)return clearInterval(c.timer);if(muted||AC.currentTime>c.endT+.25)fsStop(.2)},250)}
/* the moment's sound for the team, one of its sounds at random; false when it has none (the caller keeps the old sound) */
function sxPlay(t,m,opts){if(!t||!fsOn())return false;const c=sxPick(t,m);return c?fsClip(t,c,{...(opts||{}),mode:(opts&&opts.mode)||m}):false}

/* ---------- when the band plays ---------- */
const fsHost=()=>typeof hostT==='function'?hostT():S.home;
const fsBusy=()=>!S||!S.home||S.ff||S.simmed||S.phase==='hub';
/* the broadcast names the band as it strikes up: a chip under the bug with the band, then the song (08b BC.chip; off with
   Settings › Broadcast graphics). Only for a school the file knows or one with the user's recording, not the generic march. */
function fsCaption(t){if(!t||typeof BC==='undefined'||!BC.chip||!S.home||S.ff||(!fsFor(t)&&!sxAll(t).length))return false;
  const own=FS.cur&&FS.cur.team===t&&FS.cur.clip?sxAll(t).find(x=>x.id===FS.cur.clip):null;
  try{BC.chip(fsBand(t).name,t.c1,own?own.name:fsSongName(t)||'Fight song','band');fsFit();return true}catch(e){console.warn('band chip',e);return false}}
/* a long band name gets a little smaller instead of an ellipsis (a phone stacks the song under it, 10-ui.css) */
function fsFit(){const b=document.querySelector('#sit.band b');if(!b)return;let f=parseFloat(getComputedStyle(b).fontSize)||17;for(let i=0;i<9&&f>11&&b.scrollWidth>b.clientWidth+1;i++){f-=1;b.style.fontSize=f+'px'}}
const sxGame=()=>S.game||S.home;
const sxVis=t=>!S.neutral&&t!==fsHost()&&t!==S.home;   // the visiting side a little quieter, like its band
/* a moment for a team: its sound if it has one (after `delay` ms); nothing otherwise (the crowd and the band carry on) */
function sxMoment(t,m,delay){if(!t||fsBusy()||!fsOn()||S.conv||!sxClips(t,m).length)return false;setTimeout(()=>{if(S.home&&!S.ff)sxPlay(t,m,{visitor:sxVis(t)})},delay||0);return true}
/* breaks: the host's Timeout / break sound (at halftime without the band show, its Halftime band sound first) instead of the drumline */
function sxBreak(half){if(fsBusy()||!fsOn()||S.neutral)return;const h=fsHost(),m=half&&!(typeof bandOn==='function'&&bandOn())&&sxClips(h,'half').length?'half':'timeout';if(!sxClips(h,m).length)return;FS.dlMute=performance.now()+600;sxPlay(h,m)}
function sxThird(){if(S.down!==3||S.conv||S.neutral||fsBusy()||!fsOn())return;const h=fsHost();if(!h||(typeof defT==='function'?defT():null)!==h||!sxClips(h,'third').length)return;const k=S.q+'|'+S.clock+'|'+S.los;if(FS.third===k)return;FS.third=k;sxPlay(h,'third')}
const sxRivalry=()=>{const g=S.game;if(!g||!LG)return false;if(typeof rivOf==='function'&&rivOf(LG,g))return true;const h=T(g.h),a=T(g.a);return !!(h&&a&&(h.rival===a.id||a.rival===h.id))};
/* the drumline steps aside for a moment while a team sound starts (timeouts, breaks, the entrance) */
if(typeof drumline==='function'){const dl0=drumline;drumline=function(){if(performance.now()<(FS.dlMute||0))return;return dl0.apply(this,arguments)}}
if(typeof onFx==='function'){
  onFx('td',e=>{if(S.conv||fsBusy()||!fsOn())return;const t=e.team||(typeof offT==='function'?offT():null);if(!t)return;const v=sxVis(t);setTimeout(()=>{if(S.home&&!S.ff&&fsPlay(t,'td',{visitor:v}))fsCaption(t)},1400)});
  /* the opening kickoff: the host's Entrance sound when the entrance show did not play it, else its fight song's opening phrase */
  onFx('kickoff',e=>{if(e.why!=='Opening kickoff'||S.neutral||fsBusy()||!fsOn())return;const h=fsHost();
    if(FS.ent!==sxGame()&&sxPlay(h,'entrance')){FS.ent=sxGame();return}if(fsPlay(h,'intro'))fsCaption(h)});
  /* the final whistle: the winner's Rivalry win sound (a rivalry or trophy game), else its Victory sound, else its fight song */
  onFx('final',e=>{if(!fsOn()||!S.home)return;const w=S.score[0]===S.score[1]?null:S.score[0]>S.score[1]?S.home:S.away;if(!w){fsStop(.6);return}
    setTimeout(()=>{const o={visitor:sxVis(w)};if(sxRivalry()&&sxPlay(w,'rivalry',o))return;if(sxPlay(w,'victory',o))return;fsPlay(w,'win',o)},900)});
  for(const k of ['fg','xp','aiKick'])onFx(k,e=>{if(e&&e.good)sxMoment(e.team||(typeof offT==='function'?offT():null),'fg',350)});
  onFx('sack',e=>sxMoment(e&&e.team?(e.team===S.home?S.away:S.home):null,'stop',250));
  onFx('turnover',e=>sxMoment(e&&e.team,'stop',250));onFx('downs',e=>sxMoment(e&&e.team,'stop',250));
  onFx('timeout',e=>{if(fsBusy()||!fsOn())return;const t=e&&e.team,who=t&&sxClips(t,'timeout').length?t:S.neutral?null:fsHost();if(!who||!sxClips(who,'timeout').length)return;FS.dlMute=performance.now()+600;sxPlay(who,'timeout',{visitor:sxVis(who)})});
}
/* broadcast hooks (08b loads after this file): third down at the presnap, quarter breaks and the two-minute warning */
setTimeout(()=>{if(typeof BC==='undefined'||BC.__sx)return;BC.__sx=1;
  const wrap=(k,pre,post)=>{const f=BC[k];if(typeof f!=='function')return;BC[k]=function(){if(pre)try{pre.apply(this,arguments)}catch(e){console.warn(e)}const r=f.apply(this,arguments);if(post)try{post.apply(this,arguments)}catch(e){console.warn(e)}return r}};
  wrap('presnap',null,()=>sxThird());wrap('quarterCard',q=>sxBreak(q===3));wrap('twoMin',()=>sxBreak(false))},0);

/* ---------- Settings › Fight songs › Team sounds: the team picker, a team's moments and the sound editor ---------- */
function fsStatus(t){const e=fsFor(t);return fsHasAudio(t)?'Your fight song':e&&e.melody?'Band melody · public domain':e?'Generic march · add your sound':'Generic march'}
/* what a moment sounds like without a sound of the team's own */
function sxFallback(t,m){const e=fsFor(t),mel=e&&e.melody;return {fight:mel?'The band: '+mel.song:'The band: an original march',entrance:'The drumline',victory:'Their fight song',fg:'The crowd',stop:'The crowd',third:'The crowd',
  half:mel?'The band: '+mel.song:'The drumline cadence',rivalry:'Their Victory sound or fight song',timeout:'The drumline'}[m]||''}
function fsOpenManager(){
  const me=T(LG.user),g=typeof userGameThisWeek==='function'?userGameThisWeek():null,opp=g?T(g.h===LG.user?g.a:g.h):null,st={view:'teams',q:'',only:false,tid:null,cid:null};
  const $v=id=>document.getElementById(id);
  const meter=()=>{const u=sxUsed(),p=Math.min(100,u.b/SX_CAP*100);return `<div class="sx-store" aria-label="${sxMB(u.b)} of ${sxMB(SX_CAP)} used"><div class="sx-bar"><i style="width:${(u.b?Math.max(p,1.5):0).toFixed(1)}%"></i></div><small><b>${sxMB(u.b)}</b> of ${sxMB(SX_CAP)} · ${u.n} sound${u.n===1?'':'s'} · ${u.teams} team${u.teams===1?'':'s'}</small></div>`};
  const song=t=>{const e=fsFor(t),bd=fsBand(t),nm=fsSongName(t);return `${esc(nm||'No song imported')}${e&&e.year?' ('+e.year+')':''} · <span class="fs-band${bd.real?'':' gen'}">${esc(bd.name)}</span>`};
  const list=()=>{const ql=packNorm(st.q);let L=LG.teams.filter(t=>(!st.only||sxAll(t).length)&&(!ql||packNorm(t.city+' '+t.name+' '+t.abbr+' '+(fsSongName(t)||'')+' '+fsBand(t).name).includes(ql)));
    const rank=t=>t===me?0:t===opp?1:sxAll(t).length?2:fsFor(t)?3:4;L=L.slice().sort((a,b)=>rank(a)-rank(b)||String(a.city).localeCompare(b.city));
    return L.map(t=>{const n=sxAll(t).length;return `<button class="sx-team" data-fst="${t.id}" data-fsrow="${t.id}">${tvLogo(t,'sm')}<span class="sx-tn"><b>${esc(t.city)}${t===me?'<em>You</em>':t===opp?'<em>This week</em>':''}</b><small>${song(t)}</small></span>${n?`<span class="sx-n">${n} sound${n>1?'s':''}</span>`:''}<i class="sx-go" aria-hidden="true">›</i></button>`}).join('')||'<p class="note">No team matches.</p>'};
  const teams=()=>{const n=LG.teams.filter(t=>sxAll(t).length).length;return `<div class="eyebrow">Fight songs</div><div class="h2">Team sounds</div>
    <p class="note sx-intro">Your own sounds for any team: a fight song, an entrance, a victory song, a third-down noise… They play at that moment instead of the band; a moment without one sounds as before. Kept on this device only, never in a save.</p>${meter()}
    <div class="sx-find"><input type="search" id="fsQ" placeholder="Search teams or bands" value="${esc(st.q)}" autocomplete="off"><button class="btn sm" id="sxMine">My team</button>${opp?`<button class="btn sm ghost" id="sxOpp" aria-label="This week: ${esc(opp.city)}">${esc(opp.abbr)}</button>`:''}</div>
    <div class="chips sx-f"><button class="chipbtn" data-sxf="0" aria-pressed="${!st.only}">All teams</button><button class="chipbtn" data-sxf="1" aria-pressed="${st.only}">With sounds · ${n}</button></div>
    <div id="fsList" class="sx-list">${list()}</div><div class="btns"><button class="btn ghost" id="fsX">Done</button></div>`};
  const team=t=>`<div class="sx-top"><button class="btn sm ghost" id="sxBack">‹ Teams</button>${meter()}</div>
    <div class="sx-head">${tvLogo(t,'lg')}<div><div class="eyebrow">Team sounds${t===me?' · your team':''}</div><div class="h2">${esc(t.city)}</div><div class="note">${song(t)}</div></div></div>
    <div class="sx-ms">${SX_M.map(([m,lab,when])=>{const cl=sxClips(t,m);return `<div class="sx-m" data-m="${m}"><div class="sx-mh"><b>${lab}</b><small>${esc(when)}${cl.length>1?' · one at random':''}</small></div>
      <div class="sx-cl">${cl.map(c=>`<button class="sx-clip" data-sxc="${c.id}"><i aria-hidden="true">♪</i><span>${esc(c.name)}</span><small>${c.dur?sxClock(sxLen(c)):sxMB(c.bytes||c.b*.75)}</small></button>`).join('')||`<span class="sx-none">${esc(sxFallback(t,m))}</span>`}
      <label class="btn sm ghost sx-add">＋ Add<input type="file" accept="${SX_ACCEPT}" data-sxadd="${m}" hidden></label></div></div>`}).join('')}</div>
    <div class="btns"><button class="btn ghost" id="fsX">Done</button></div>`;
  const edit=(t,c)=>{const d=+c.dur||0;return `<div class="sx-top sx-et"><button class="btn sm ghost" id="sxBack">‹ ${esc(t.city)}</button><span class="sx-crumb">${esc(SX_ML[c.m][1])}</span>
    <input type="text" id="sxName" class="sx-name" maxlength="40" value="${esc(c.name)}" aria-label="Sound name" autocomplete="off"></div>
    <div class="sx-wave" style="--c1:${t.c1}"><div class="sx-wi"><canvas id="sxWave" aria-label="Waveform"></canvas><i class="sx-ph" id="sxPh" hidden></i></div><span class="sx-wl" id="sxWl">Reading the sound…</span></div>
    <div class="sx-times"><span id="sxTs"></span><b id="sxTl"></b><span id="sxTe"></span></div>
    <div class="sx-ctl"><div class="sx-sl two"><label><span>Start</span><input type="range" id="sxS" min="0" max="${d||1}" step="0.05" value="${+c.s||0}"></label><label><span>End</span><input type="range" id="sxE" min="0" max="${d||1}" step="0.05" value="${c.e>0?c.e:d||1}"></label></div>
    <div class="sx-sl"><label><span>Volume <b id="sxVv"></b></span><input type="range" id="sxV" min="0" max="150" step="5" value="${Math.round((c.vol==null?1:c.vol)*100)}"></label></div>
    <div class="sx-sl two"><label><span>Fade in <b id="sxFiv"></b></span><input type="range" id="sxFi" min="0" max="5" step="0.1" value="${+c.fi||0}"></label><label><span>Fade out <b id="sxFov"></b></span><input type="range" id="sxFo" min="0" max="5" step="0.1" value="${+c.fo||0}"></label></div>
    <label class="sx-mom"><span>Moment</span><select id="sxMom">${SX_M.map(([m,l])=>`<option value="${m}"${m===c.m?' selected':''}>${l}</option>`).join('')}</select></label></div>
    <div class="btns sx-acts"><button class="btn" id="sxPrev">▶ Preview</button><label class="btn ghost">Replace<input type="file" accept="${SX_ACCEPT}" id="sxRep" hidden></label><button class="btn ghost sx-del" id="sxDel">Delete</button><button class="btn ghost" id="sxDone">Done</button></div>`};
  const paint=()=>{const t=st.tid!=null?T(st.tid):null,c=t&&st.cid?sxAll(t).find(x=>x.id===st.cid):null;if(st.view==='clip'&&!c)st.view=t?'team':'teams';if(st.view==='team'&&!t)st.view='teams';
    openModal(st.view==='clip'?edit(t,c):st.view==='team'?team(t):teams(),true);const mb=$('#modalBody');if(mb)mb.classList.add('sx-panel');on('fsX',()=>{fsStop(.3);closeModal()});
    if(st.view==='teams')bindTeams();else if(st.view==='team')bindTeam(t);else bindClip(t,c)};
  const go=(view,tid,cid)=>{if(FS.cur&&FS.cur.mode==='preview')fsStop(.2);st.view=view;if(tid!==undefined)st.tid=tid;st.cid=cid||null;paint()};
  const add=(t,m,file,old)=>{toast(old?'Replacing the sound…':'Importing the sound…');sxImport(t,m,file,old).then(c=>{toast(old?'Sound replaced':`Added to ${SX_ML[c.m][1]}`);go('clip',t.id,c.id)}).catch(e=>{console.warn('import',e);toast(e&&e.message||'Could not import that file')})};
  const bindTeams=()=>{const fill=()=>{const l=$v('fsList');if(!l)return;l.innerHTML=list();l.querySelectorAll('[data-fst]').forEach(b=>b.onclick=()=>go('team',+b.dataset.fst))};fill();
    const q=$v('fsQ');if(q)q.oninput=()=>{st.q=q.value;fill()};on('sxMine',()=>go('team',me.id));if(opp)on('sxOpp',()=>go('team',opp.id));
    document.querySelectorAll('[data-sxf]').forEach(b=>b.onclick=()=>{st.only=b.dataset.sxf==='1';paint()})};
  const bindTeam=t=>{on('sxBack',()=>go('teams'));document.querySelectorAll('[data-sxc]').forEach(b=>b.onclick=()=>go('clip',t.id,b.dataset.sxc));
    document.querySelectorAll('[data-sxadd]').forEach(f=>f.onchange=()=>{const file=f.files&&f.files[0];f.value='';if(file)add(t,f.dataset.sxadd,file)})};
  const bindClip=(t,c)=>{const cv=$v('sxWave');let pk=SX.peaks.get(c.id)||null,raf=0;const dur=()=>+c.dur||0;
    const label=()=>{const d=dur(),s0=+c.s||0,e0=c.e>s0?+c.e:d,set=(id,x)=>{const el=$v(id);if(el)el.textContent=x};set('sxTs',sxClock(s0));set('sxTe',sxClock(e0));set('sxTl',d?`${(e0-s0).toFixed(1)} s of ${d.toFixed(1)} s`:'');
      set('sxVv',Math.round((c.vol==null?1:c.vol)*100)+'%');set('sxFiv',(+c.fi||0).toFixed(1)+' s');set('sxFov',(+c.fo||0).toFixed(1)+' s')};
    const draw=()=>{if(!cv||!cv.isConnected)return;const r=cv.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1),W=Math.max(10,Math.round(r.width*dpr)),H=Math.max(10,Math.round(r.height*dpr));if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;
      const x=cv.getContext('2d');x.clearRect(0,0,W,H);if(!pk)return;const d=dur()||1,s0=(+c.s||0)/d,e0=(c.e>0?+c.e:d)/d,n=pk.length,bw=W/n,col=t.c1&&lum(t.c1)>.06?t.c1:'#FFD23F';let mx=0;for(const v of pk)mx=Math.max(mx,v);const k=mx>0?1/mx:1;
      x.fillStyle='rgba(255,255,255,.06)';x.fillRect(s0*W,0,(e0-s0)*W,H);
      for(let i=0;i<n;i++){const u=(i+.5)/n,inS=u>=s0&&u<=e0,h=Math.max(2*dpr,pk[i]*k*H*.9);x.fillStyle=inS?col:'rgba(235,238,244,.22)';x.fillRect(i*bw+bw*.18,(H-h)/2,Math.max(1,bw*.64),h)}
      x.fillStyle='#F4F2EA';for(const u of [s0,e0])x.fillRect(Math.min(W-2*dpr,Math.max(0,u*W-dpr)),0,2*dpr,H)};
    const ready=b=>{if(b&&!pk){pk=sxPeaks(b,240);SX.peaks.set(c.id,pk)}const d=dur();for(const id of ['sxS','sxE']){const el=$v(id);if(el)el.max=d||1}const e=$v('sxE');if(e)e.value=c.e>0?c.e:d;const s=$v('sxS');if(s)s.value=+c.s||0;
      const w=$v('sxWl');if(w)w.hidden=true;label();requestAnimationFrame(draw)};
    if(pk)ready(null);else sxBuf(t,c).then(ready).catch(e=>{const w=$v('sxWl');if(w)w.textContent='This sound could not be read';console.warn(e)});label();
    const num=(id,f)=>{const el=$v(id);if(el){el.oninput=()=>{f(+el.value,el);label();draw()};el.onchange=()=>sxSave()}};
    num('sxS',(v,el)=>{const d=dur(),e=c.e>0?+c.e:d;c.s=+clamp(v,0,Math.max(0,e-.1)).toFixed(2);if(c.s!==v)el.value=c.s});
    num('sxE',(v,el)=>{const d=dur(),e=+Math.max(v,(+c.s||0)+.1).toFixed(2);c.e=d&&e>=d-.02?0:e;if(e!==v)el.value=e});
    num('sxV',v=>{c.vol=+(v/100).toFixed(2)});num('sxFi',v=>{c.fi=v});num('sxFo',v=>{c.fo=v});
    const nm=$v('sxName');if(nm){nm.oninput=()=>{c.name=nm.value.replace(/\s+/g,' ').trim().slice(0,40)||'My sound'};nm.onchange=()=>sxSave()}
    const mo=$v('sxMom');if(mo)mo.onchange=()=>{c.m=mo.value;sxSave();paint()};
    const ph=$v('sxPh'),btn=$v('sxPrev'),idle=()=>{if(ph)ph.hidden=true;if(btn&&btn.dataset.on){btn.textContent='▶ Preview';delete btn.dataset.on}raf=0};
    const tick=()=>{const cur=FS.cur;if(!cur||cur.clip!==c.id||!ph||!ph.isConnected)return idle();if(cur.endT){const d=dur()||1,u=((cur.s0||0)+clamp(AC.currentTime-cur.t0,0,cur.endT-cur.t0))/d;ph.hidden=false;ph.style.left=(clamp(u,0,1)*100)+'%'}raf=requestAnimationFrame(tick)};
    on('sxPrev',()=>{if(typeof ac==='function')ac();if(FS.cur&&FS.cur.clip===c.id){fsStop(.2);return idle()}sxSave();if(!fsClip(t,c,{mode:'preview',len:600})){toast('Sound is off: turn it on in Settings › Graphics & sound');return}btn.textContent='■ Stop';btn.dataset.on=1;if(!raf)raf=requestAnimationFrame(tick)});
    const rp=$v('sxRep');if(rp)rp.onchange=()=>{const file=rp.files&&rp.files[0];rp.value='';if(file)add(t,c.m,file,c)};
    on('sxDel',()=>{const b=$v('sxDel');if(!b.dataset.arm){b.dataset.arm=1;b.textContent='Delete for good?';setTimeout(()=>{if(b.isConnected){delete b.dataset.arm;b.textContent='Delete'}},3200);return}sxRemove(t,c);toast('Sound deleted');go('team',t.id)});
    const back=()=>{sxSave();go('team',t.id)};on('sxBack',back);on('sxDone',back)};
  openModal('<p class="note">Loading your sounds…</p>',true);sxLoad().then(paint);
}
if(typeof SETTINGS_EXTRA!=='undefined')SETTINGS_EXTRA.unshift(
  {card:'Fight songs',key:'fightSongs',label:'Fight songs',opts:[[1,'On'],[0,'Off']],def:1,bool:true,after:v=>{if(!v)fsStop(.3)},
    note:'The band plays the scoring team’s fight song after touchdowns, the host’s at the opening kickoff and the winner’s at the final whistle. Melodies come from an imported fight-songs file (public-domain songs only). Team sounds: your own sounds for any team and moment, played instead of the band.'},
  {card:'Fight songs',label:'Team sounds',button:'Import & edit…',id:'fsManage',onClick:()=>fsOpenManager()});
