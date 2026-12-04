/* =========================================================
   01c · Menu styles. Settings › Look › Menu style picks one for the device (KV 'gl.ui'):
     team       Team colors (the default, also for saves made before it existed): every menu is themed from the
                user's school, c1/c2 run through the contrast math below
     broadcast  the step 7 TV-graphics look, unchanged
   One root attribute (html[data-ui]) and custom properties carry it; the stylesheets read tokens, not team colours.
   Network score bugs (07c/07d) never read these: they are the networks' graphics.

   Palette (uiPalette): colours are handled in OKLCH so a lightness change keeps the hue, and every pair that carries
   text is checked with the WCAG 2 contrast ratio (relative luminance), moving lightness until it passes:
     band   the big team surface (hub header, title strips, backdrop tint): c1, or c2 when c1 is pale and c2 is deep
            (Carolina blue and navy: a navy header); a pale grey/white pair becomes graphite
     bg0-3  near-black surfaces tinted with the band's hue (less chroma for oranges and yellows, which go muddy)
     pri    fills that carry a label (primary buttons, the active tab, selected chips): c1, or c2 when c1 is black,
            white or grey; an all-black school gets chalk. Lifted off the dark surfaces, then fitted to its ink
     acc    the accent for state on dark surfaces (focus ring, toggles, progress, underlines, highlighted text): the
            partner colour (or the primary when the partner is black), lifted to 4.5:1 on the lightest panel
     ink    each fill's text is white or near-black, whichever reads better, and the fill moves until it reaches 4.5:1
   The QA (tools/qa/uitheme.js) measures the rendered result for eight schools.
   ========================================================= */
const UI_INK_D='#0B0E14',UI_INK_L='#FFFFFF',UI_FALL={c1:'#1F3354',c2:'#F2C230'};   /* title and setup before a school is picked: slate and goalpost gold */
const uiHex=h=>{let s=String(h||'').trim().replace(/^#/,'');if(/^[0-9a-f]{3}$/i.test(s))s=s.replace(/./g,c=>c+c);if(!/^[0-9a-f]{6}$/i.test(s))return null;const n=parseInt(s,16);return [n>>16&255,n>>8&255,n&255]};
const uiToHex=a=>'#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('').toUpperCase();
const uiLin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4};
/* WCAG relative luminance and contrast ratio */
const uiRL=h=>{const a=uiHex(h)||[0,0,0];return .2126*uiLin(a[0])+.7152*uiLin(a[1])+.0722*uiLin(a[2])};
const uiCR=(a,b)=>{const x=uiRL(a),y=uiRL(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
/* sRGB hex ⇄ OKLCH [L 0-1, C, H degrees]; out-of-gamut colours lose chroma until they fit */
function uiLch(h){const [r,g,b]=(uiHex(h)||[0,0,0]).map(uiLin);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  const L=.2104542553*l+.793617785*m-.0040720468*s,A=1.9779984951*l-2.428592205*m+.4505937099*s,B=.0259040371*l+.7827717662*m-.808675766*s;
  return [L,Math.hypot(A,B),(Math.atan2(B,A)*180/Math.PI+360)%360]}
function uiFromLch(L,C,H){L=clamp(L,0,1);const enc=v=>{v=clamp(v,0,1);return 255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)};
  for(let c=Math.max(0,C),i=0;;c*=.9,i++){const a=c*Math.cos(H*Math.PI/180),b=c*Math.sin(H*Math.PI/180);
    const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
    const r=4.0767416621*l-3.3077115913*m+.2309699292*s,g=-1.2684380046*l+2.6097574011*m-.3413193965*s,bb=-.0041960863*l-.7034186147*m+1.707614701*s;
    if(r>-.0005&&r<1.0005&&g>-.0005&&g<1.0005&&bb>-.0005&&bb<1.0005||c<.001||i>60)return uiToHex([enc(r),enc(g),enc(bb)])}}
const uiShift=(h,dL)=>{const o=uiLch(h);return uiFromLch(o[0]+dL,o[1],o[2])};
/* move a fill's lightness away from its ink until the pair reaches `min` (white ink darkens it, dark ink lightens it) */
function uiFit(fill,ink,min,dir){let o=uiLch(fill),c=fill;const d=dir||(uiRL(ink)>.5?-1:1);for(let i=0;i<100&&uiCR(c,ink)<min;i++){o=[o[0]+d*.01,o[1],o[2]];c=uiFromLch(o[0],o[1],o[2]);if(o[0]<=0||o[0]>=1)break}return c}
/* lighten a colour (hue kept) until it stands `min`:1 off a dark surface */
function uiLift(c,bg,min){let o=uiLch(c);for(let i=0;i<100&&uiCR(c,bg)<min;i++){o=[o[0]+.01,o[1],o[2]];c=uiFromLch(o[0],o[1],o[2]);if(o[0]>=1)break}return c}
const uiInkFor=c=>uiCR(c,UI_INK_L)>=uiCR(c,UI_INK_D)?UI_INK_L:UI_INK_D;
function uiPalette(c1,c2){
  c1=uiHex(c1)?uiToHex(uiHex(c1)):UI_FALL.c1;c2=uiHex(c2)?uiToHex(uiHex(c2)):c1;
  const o1=uiLch(c1),o2=uiLch(c2),L1=uiRL(c1),L2=uiRL(c2),chrom=o=>o[1]>=.045,usable=c=>chrom(uiLch(c))||uiRL(c)>.35;
  /* band: the big team surface */
  let band=c1;if(L1>.42&&L2<.2&&(chrom(o2)||L2<.03))band=c2;
  if(!chrom(uiLch(band))&&uiRL(band)>.42)band='#30333A';
  const ob=uiLch(band),hue=ob[2],cap=hue>=50&&hue<=115?.016:hue>=25&&hue<50?.026:.036,tint=ob[1]<.03?0:Math.min(ob[1]*.34,cap);
  const bg0=uiFromLch(.165,tint,hue),bg1=uiFromLch(.215,tint*.92,hue),bg2=uiFromLch(.262,tint*.85,hue),bg3=uiFromLch(.33,tint*.8,hue),line=uiFromLch(.46,tint*.9,hue);
  const ink='#F4F2ED',mute=uiLift(uiFromLch(.79,Math.min(tint*.6,.02),hue),bg3,4.6),faint=uiLift(uiFromLch(.6,Math.min(tint*.6,.02),hue),bg1,3.2);
  const bInk=uiInkFor(band);band=uiFit(band,bInk,4.6);const band2=uiFit(uiShift(band,bInk===UI_INK_L?-.075:-.045),bInk,4.6);
  /* primary fills */
  let pri=c1,from=1;if(!chrom(o1)&&(chrom(o2)||L2>.35)||L1<.035&&chrom(o2)&&L2>.18){pri=c2;from=2}   /* black/white/grey primary, or near-black with a bright partner (navy & gold): the partner */
  if(!chrom(uiLch(pri))&&uiRL(pri)<.2)pri='#E9E6E0';
  if(uiCR(pri,bg1)<1.9)pri=uiLift(pri,bg1,1.9);
  const pInk=uiInkFor(pri);pri=uiFit(pri,pInk,4.6);const pri2=uiFit(uiShift(pri,pInk===UI_INK_L?-.07:-.05),pInk,4.6);
  /* accent */
  let acc=from===2?(L1>.35?c1:pri):band===c2?pri:usable(c2)?c2:pri;
  if(!chrom(uiLch(acc))&&uiRL(acc)<.35)acc=ink;
  acc=uiLift(acc,bg3,4.6);const aInk=uiInkFor(acc);
  /* derived surfaces, each checked against the text it carries */
  const mix=(a,b,t)=>{const x=uiHex(a),y=uiHex(b);return uiToHex(x.map((v,i)=>v*t+y[i]*(1-t)))};
  const strip=uiFit(uiFit(mix(band,bg2,.38),ink,4.6),mute,4.6,-1),hl=uiFit(uiFit(mix(pri,bg1,.28),ink,4.6),mute,4.6,-1),   /* strips and the you-row carry grey labels too */
    band3=uiFit(uiShift(band,bInk===UI_INK_L?-.1:.07),bInk,4.6);
  const ind=uiCR(acc,pri)>=1.6?acc:pInk;   /* the indicator bar on a team fill: the accent, or the fill's ink when the two are too alike */
  /* light/shade overlays that only ever move a fill away from its ink (white text: darker below; dark text: lighter above) */
  const sh=ink2=>ink2===UI_INK_L?['rgba(255,255,255,0)','rgba(0,0,0,.24)','rgba(0,0,0,.16)']:['rgba(255,255,255,.26)','rgba(255,255,255,0)','rgba(255,255,255,.22)'];
  const [bHi,bLo,bPat]=sh(bInk),[pHi,pLo]=sh(pInk);
  return {c1,c2,band,band2,band3,bInk,bg0,bg1,bg2,bg3,line,ink,mute,faint,pri,pri2,pInk,acc,aInk,strip,hl,ind,bHi,bLo,bPat,pHi,pLo};
}
const UI={
  cur:null,pal:null,logo:'',
  style(){const v=KV.get('gl.ui');return v==='broadcast'?'broadcast':'team'},
  set(v){KV.set('gl.ui',v==='broadcast'?'broadcast':'team');this.apply(this.cur)},
  /* the palette for a school (null: the fallback); applyTeamTheme (04) and the title screen call this */
  apply(t){
    this.cur=t||null;const team=this.style()==='team',d=document.documentElement,r=d.style;d.dataset.ui=team?'team':'broadcast';
    const c1=t?t.c1:UI_FALL.c1,c2=t?t.c2:UI_FALL.c2,P=this.pal=uiPalette(c1,c2);
    for(const k of ['band','band2','band3','bInk','bg0','bg1','bg2','bg3','line','ink','mute','faint','pri','pri2','pInk','acc','aInk','strip','hl','ind','bHi','bLo','bPat','pHi','pLo'])r.setProperty('--tm-'+k,P[k]);
    /* the tokens the older stylesheets use: the raw school colours in Broadcast (as before), the fitted ones in Team colors */
    const raw=c=>uiHex(c)?c:UI_FALL.c1;
    if(team||t){r.setProperty('--team',team?P.pri:raw(c1));r.setProperty('--team2',team?P.acc:raw(c2));r.setProperty('--btn-ink',team?P.pInk:inkOn(raw(c1)))}   /* Broadcast title: untouched, as before */
    let lg='';try{lg=t&&typeof teamLogoURL==='function'?teamLogoURL(t,true)||t.logo||'':t&&t.logo||''}catch(e){}
    r.setProperty('--tm-wmF',P.bInk===UI_INK_L?'brightness(0)':'brightness(0) invert(1)');r.setProperty('--tm-wmO',P.bInk===UI_INK_L?'.2':'.34');   /* the header watermark only ever deepens the contrast */
    this.logo=lg;r.setProperty('--tm-logo',lg?`url("${String(lg).replace(/["\\]/g,'')}")`:'none');
    try{const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=team?P.bg0:'#090C12'}catch(e){}
  }
};
document.documentElement.dataset.ui=UI.style();
/* segmented controls (both styles, 99v): menus redraw on every tap, so the pressed pill slides from where the last
   drawing of the same control (by id) had it to the new choice; aria-pressed flips in place slide too. Skipped with
   reduced motion and for controls without an id. The pressed button's own fill comes back when the pill lands. */
const SEG_POS=new Map();
function uiSegSlide(seg){
  if(!seg||!seg.id||!seg.isConnected||seg.classList.contains('tg'))return;const b=seg.querySelector(':scope>button[aria-pressed="true"]');if(!b){SEG_POS.delete(seg.id);return}
  const n={x:b.offsetLeft,y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight,v:b.dataset.v},o=SEG_POS.get(seg.id);if(!n.w)return;SEG_POS.set(seg.id,n);
  if(!o||o.v===n.v||o.w===0||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const cs=getComputedStyle(b),hl=document.createElement('i'),put=p=>{hl.style.left=p.x+'px';hl.style.top=p.y+'px';hl.style.width=p.w+'px';hl.style.height=p.h+'px'};
  hl.className='seg-hl';hl.setAttribute('aria-hidden','true');hl.style.backgroundColor=cs.backgroundColor;hl.style.backgroundImage=cs.backgroundImage;
  for(const x of seg.querySelectorAll(':scope>.seg-hl'))x.remove();
  put(o);seg.classList.add('sliding');seg.prepend(hl);void hl.offsetWidth;put(n);
  setTimeout(()=>{hl.remove();if(!seg.querySelector(':scope>.seg-hl'))seg.classList.remove('sliding')},240)}
(()=>{if(typeof MutationObserver==='undefined')return;
  const seen=new Set(),mo=new MutationObserver(recs=>{seen.clear();
    for(const r of recs){if(r.type==='attributes'){const s=r.target.parentElement;if(s&&s.classList.contains('seg'))seen.add(s);continue}
      for(const nd of r.addedNodes){if(nd.nodeType!==1)continue;if(nd.matches('.seg[id]'))seen.add(nd);for(const s of nd.querySelectorAll('.seg[id]'))seen.add(s)}}
    for(const s of seen)try{uiSegSlide(s)}catch(e){}});
  const go=()=>{for(const id of ['hubBody','setupBody','modalBody']){const e=document.getElementById(id);if(e)mo.observe(e,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']})}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()})();
