/* =========================================================
   06 · Canvas, camera transform, touch & keyboard input
   Runners and defenders use a floating joystick: put a finger down anywhere and drag.
   ========================================================= */
const cv=$('#field'),ctx=cv.getContext('2d');
let W=0,H=0,DPR=1,sc=12,topY=80,cam={x:45,y:CEN,z:1};
const scE=()=>sc*cam.z*zoomMul();
const midY=()=>topY+(H-topY-SAFE.b*.6)/2;
const X=x=>(x-cam.x)*scE()+W/2, Y=y=>(y-cam.y)*scE()*VY+midY();
const toWorld=(sx,sy)=>is3D()?screenToField(sx,sy,.9):[(sx-W/2)/scE()+cam.x,(sy-midY())/(scE()*VY)+cam.y];   // 3D (08t): the ray meets a plane at chest height, where a tap on a player lands
function resize(){
  DPR=Math.min(3,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;
  cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);cv.style.width=W+'px';cv.style.height=H+'px';
  if(typeof sbPlace==='function')sbPlace();   // the bug's side follows the orientation (07c)
  const sb=$('#sb'),bottomBug=document.documentElement.dataset.bug==='bottom';
  topY=(sb.hidden||bottomBug?20:sb.getBoundingClientRect().bottom)+6;
  /* camera scale fitted to this phone (06a): consistent player size, enough field, clear of the notch / Dynamic Island and the HUD */
  SAFE=safeInsets();const av=H-topY-(bottomBug&&!sb.hidden?Math.max(70,H-sb.getBoundingClientRect().top+4):0);sc=fitScale(av);
}
addEventListener('resize',resize);
/* ---------- reading a touch (tuned for a real iPhone; shared by Arcade 06c and Simulation) ----------
   Distances are shares of the screen's short side U (390 pt on an iPhone 14-16, either way up), so one physical stroke
   reads the same on every phone and orientation. Times are the touch's own timestamps (iOS stamps the touch itself, not
   the busy frame that gets round to it); speed is measured over the last GST.win ms before the finger lifts.
     tap    up within tapT ms, never more than tap·U from where it went down (a rolling fingertip still taps)
     flick  one quick straight stroke: up within flickT ms, at least flickD·U long, still moving at flickV·U per second or
            more as it lifts, not bent (net / path >= straight). Debounce: once a drag has settled into a steer (past the
            slop, then slower than settle × the flick speed) or stayed down past flickT it is a drag for good
     drag   everything else (steering, a defender's run, the sling pull): it never fires a move on release
   Settings › Controls & camera: Flick sensitivity scales the flick bars (higher = easier), Steering the drag radius,
   Aim the pull for a given depth (1 = as tuned, .5-1.5). */
const GST={tap:.045,tapT:330,flickD:.075,flickV:1.7,flickT:320,win:48,straight:.72,slop:.022,settle:.33,rev:150};
const ctlSens=k=>{const v=LG&&LG.settings?+LG.settings[{steer:'sensSteer',aim:'sensAim',flick:'sensFlick'}[k]]:NaN;return v>=.4&&v<=2?v:1};
const gU=()=>Math.max(280,Math.min(W||innerWidth,H||innerHeight));
function gstNow(e,t){const n=performance.now(),s=e&&e.timeStamp;return (!t||t.clk!=='p')&&s>0&&Math.abs(s-n)<1500?s:n}
function gstStart(t,e){const s=e&&e.timeStamp,n=performance.now();t.clk=s>0&&Math.abs(s-n)<1500?'e':'p';t.t0=gstNow(e,t);t.hist=[[t.t0,t.x,t.y]];t.path=0;t.age=0;t.steer=0;t.multi=0;return t}
/* speed (px/s) over at least the last GST.win ms (the whole touch when it is shorter); a finger that stopped reads ~0 */
function gstVel(t,te){const h=t.hist,l=h[h.length-1];let k=h.length-1;while(k>0&&te-h[k][0]<GST.win)k--;const s=h[k];return hyp(l[1]-s[1],l[2]-s[2])/Math.max(8,te-s[0])*1000}
function gstMove(t,e){const te=gstNow(e,t),h=t.hist,l=h[h.length-1];t.path+=hyp(t.x-l[1],t.y-l[2]);h.push([Math.max(te,l[0]),t.x,t.y]);while(h.length>3&&te-h[1][0]>220)h.shift();
  t.age=te-t.t0;t.moved=Math.max(t.moved,hyp(t.x-t.sx,t.y-t.sy));
  if(!t.steer&&t.moved>GST.slop*gU()){const fs=ctlSens('flick');if(t.age>GST.flickT*(.75+.25*fs)||t.age>110&&gstVel(t,te)<GST.flickV*gU()/fs*GST.settle)t.steer=1}}
/* the finished touch: {k:'tap'|'flick'|'drag'|'multi', dx, dy (px, screen), d, v (px/s), ms}; ARC.last keeps it (QA) */
function gstRead(t,e){
  if(e&&e.clientX!=null){t.x=e.clientX;t.y=e.clientY}gstMove(t,e);
  const U=gU(),fs=ctlSens('flick'),te=t.hist[t.hist.length-1][0],ms=te-t.t0,dx=t.x-t.sx,dy=t.y-t.sy,d=hyp(dx,dy),v=gstVel(t,te),str=d/Math.max(d,t.path,1);
  let k='drag';if(t.multi)k='multi';else if(ms<=GST.tapT&&t.moved<=Math.max(10,GST.tap*U))k='tap';
  else if(!t.steer&&ms<=GST.flickT*(.75+.25*fs)&&d>=GST.flickD*U/fs&&v>=GST.flickV*U/fs&&str>=GST.straight)k='flick';
  const g={k,dx,dy,d:Math.round(d),v:Math.round(v),ms:Math.round(ms),steer:!!t.steer,mode:t.arc||t.mode};if(typeof ARC==='object')ARC.last=g;return g}
const aimScale=()=>maxRange()/(Math.min(W,H)*.55)*ctlSens('aim');
function updateAim(){
  if(!touch||touch.mode!=='aim'||!play||play.thrown||S.phase!=='live'){aim=null;return}
  const k=aimScale(),mr=maxRange();let [ax,ay]=is3D()?g3Aim(touch.sx-touch.x,touch.sy-touch.y,k,Q):[(touch.sx-touch.x)*k,(touch.sy-touch.y)*k/VY];const d=hyp(ax,ay);if(d>mr){ax*=mr/d;ay*=mr/d}
  const dd=Math.min(d,mr);aim={x:Q.x+ax,y:Q.y+ay,err:aimError(dd,S.bullet)*(S.lob&&!S.bullet?.9:1),bullet:S.bullet,lob:S.lob&&!S.bullet};
}
/* the floating stick: its ring is .18·U (70 px on a 390-pt phone) over Steering sensitivity; m is reported on the 70-px
   scale the engine's dead zone (m > 12) was tuned for */
function updateStick(t){
  const R0=gU()*.18/ctlSens('steer');let dxs=t.x-t.ox,dys=t.y-t.oy,m=hyp(dxs,dys);
  if(m>R0){t.ox=t.x-dxs/m*R0;t.oy=t.y-dys/m*R0;dxs=t.x-t.ox;dys=t.y-t.oy;m=R0}
  m*=70/R0;
  if(is3D()){const u=g3ScreenVec(dxs,dys,t.ox,t.oy);stick={dx:u[0],dy:u[1],m,R:R0,ox:t.ox,oy:t.oy,x:t.x,y:t.y};return}   // 3D: the field direction under the drag
  const wy=dys/VY,n=hyp(dxs,wy)||1;stick={dx:dxs/n,dy:wy/n,m,R:R0,ox:t.ox,oy:t.oy,x:t.x,y:t.y};
}
function defenderAt(sx,sy){const [wx,wy]=toWorld(sx,sy);let b=null,bd=2.6;for(const d of DEF){const dd=hyp(d.x-wx,(d.y-wy)*.8);if(dd<bd){bd=dd;b=d}}return b}
['touchstart','touchmove','gesturestart','contextmenu','selectstart','dblclick'].forEach(ev=>cv.addEventListener(ev,e=>{if(e.cancelable)e.preventDefault()},{passive:false}));
cv.addEventListener('pointerdown',e=>{
  ac();if(S.paused)return;
  if(S.phase==='kick'){if(!S.auto)kickTap();return}
  /* a tap skips: the replay (unless drawing on it), or what is left of the dead-ball beat (not in the first instant,
     so a finger still mashing TACKLE at the whistle doesn't skip the result) */
  if(S.phase==='replay'){if(typeof RP!=='undefined'&&RP&&RP.draw){if(typeof teleDown==='function')teleDown(e)}else if(typeof endReplay==='function')endReplay();return}
  if(S.phase==='dead'&&play&&deadT>.2&&performance.now()-(S.deadAt||0)>350&&$('#celebSheet').hidden){deadT=.12;return}
  if(S.phase==='presnap'&&!meOff()){if(typeof dadjTap==='function'&&dadjTap(e.clientX,e.clientY))return;const d=defenderAt(e.clientX,e.clientY);if(d)switchDefender(d);return}
  if(S.phase==='presnap'&&hotRouteAt(e.clientX,e.clientY))return;
  /* a play is called: tapping the field (anywhere but a receiver, who takes a hot route) snaps it (Settings › Gameplay) */
  if(S.phase==='presnap'&&meOff()&&S.pc&&!S.auto&&LG.settings.tapSnap!==false&&!$('#snapBar').hidden&&$('#adjMenu').hidden&&$('#hotBar').hidden&&!S.motion){$('#snapGo').click();return}
  if(S.phase!=='live'||!play)return;
  if(S.auto&&!autoSprite())return;   // autopilot (05h): the AI has every player
  if(arcade()&&arcDown(e))return;   // Arcade controls (06c)
  if(touch&&touch.mode==='aim'&&e.pointerId!==touch.id){S.bullet=!S.bullet;$('#bulletBtn').setAttribute('aria-pressed',String(S.bullet));updateAim();return}
  if(touch)return;
  try{cv.setPointerCapture(e.pointerId)}catch(_){}
  const t=gstStart({id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,ox:e.clientX,oy:e.clientY,moved:0},e);
  const ex=S.auto?autoSprite():null;   // Road to Glory: a receiver / back steers himself, the QB stays AI
  if(!meOff())t.mode='dstick';   // meOff (10f): with two players, the touch player's side
  else if(ex&&ex!==Q)t.mode='stick';
  else if(play.type==='pass'&&!play.thrown&&!play.scramble&&play.carrier===Q)t.mode='aim?';
  else if(isRunner())t.mode='stick';else return;
  touch=t;
});
cv.addEventListener('pointermove',e=>{
  if(S.phase==='replay'&&typeof teleMove==='function'){teleMove(e);return}
  if(!touch||e.pointerId!==touch.id)return;
  if(touch.arc){arcMove(e);return}
  touch.x=e.clientX;touch.y=e.clientY;gstMove(touch,e);
  if(touch.mode==='aim?'&&touch.moved>Math.max(10,GST.tap*gU()))touch.mode='aim';
  if(touch.mode==='aim')updateAim();
  if(touch.mode==='stick'||touch.mode==='dstick')updateStick(touch);
});
function up(e){
  if(S.phase==='replay'&&typeof teleUp==='function'){teleUp(e);return}
  if(!touch||e.pointerId!==touch.id)return;const t=touch;touch=null;stick=null;
  if(e.type==='pointercancel'){aim=null;return}   // iOS took the touch back (a system swipe, an alert): nothing fires
  if(t.arc){arcUp(t,e);return}
  if(S.phase!=='live'||!play){aim=null;return}
  if(t.mode==='aim'&&aim&&!play.thrown){if(hyp(aim.x-Q.x,aim.y-Q.y)>2.5)throwBall(aim.x,aim.y,S.bullet);aim=null;return}
  if(t.mode==='aim?'&&!play.thrown){play.scramble=true;play.scrT=play.t;if(!S.conv){tstat().rushAtt++;ps(Q).ra++}hint('Scramble! Drag to steer · JUKE / SPIN / TRUCK');$('#bulletBtn').hidden=true;aim=null;hideActs();showActs();return}
  const g=gstRead(t,e),ddx=g.dx,ddy=g.dy;
  if(t.mode==='stick'&&isRunner()&&(!S.auto||userCtl(play.carrier))&&g.k==='flick'){if(Math.abs(ddx)>Math.abs(ddy)&&ddx>0)doDive();else if(Math.abs(ddy)>=Math.abs(ddx))doJuke(Math.sign(ddy)||1)}
  if(t.mode==='dstick'&&g.k==='tap'){const d=defenderAt(t.x,t.y);if(d&&d!==S.ctrl)switchDefender(d);else userTackle()}
}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
/* keyboard (for testing on a computer) */
const KEYS={};
function keyStick(){const x=(KEYS.ArrowRight?1:0)-(KEYS.ArrowLeft?1:0),y=(KEYS.ArrowDown?1:0)-(KEYS.ArrowUp?1:0);if(!x&&!y){if(stick&&stick.key)stick=null;return}const n=hyp(x,y);stick={dx:x/n,dy:y/n,m:60,key:true}}
addEventListener('keydown',e=>{
  if(S.phase==='kick'&&(e.key===' '||e.key==='Enter')){e.preventDefault();kickTap();return}
  if(S.phase==='presnap'&&(e.key===' '||e.key==='Enter')&&!$('#snapBar').hidden){e.preventDefault();$('#snapGo').click();return}
  if(e.key.startsWith('Arrow')){KEYS[e.key]=true;if(S.phase==='live')keyStick()}
  if(S.phase==='live'&&play){
    if(e.key==='b'&&!play.thrown){S.bullet=!S.bullet;$('#bulletBtn').setAttribute('aria-pressed',String(S.bullet))}
    if(isRunner()&&meOff()){if(e.key==='j')doJuke(-1);if(e.key==='k')doJuke(1);if(e.key==='s')doSpin();if(e.key==='t')doTruck();if(e.key==='d')doDive();if(e.key===' '){e.preventDefault();doHurdle()}}
    if(!meOff()){if(e.key===' '){e.preventDefault();userTackle()}if(e.key==='x')switchDefender()}
  }
});
addEventListener('keyup',e=>{if(e.key.startsWith('Arrow')){KEYS[e.key]=false;keyStick()}});
