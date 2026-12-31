/* tilt: the liquid surface stays level while the glass turns with the phone */
/* The surface is perfectly still at rest. A damped spring swings it past level and back when the phone
   turns, and ripples (amplitude A) appear only when the liquid is disturbed, then die away. */
var tilt={on:false,asking:false,denied:false,visible:true,target:0,cur:0,vel:0,A:0,ph:0,last:0,raf:0,sgn:0,pax:null,got:false,timer:0};
function waveD(y0,A){
  var d='M-60 '+y0+' q15 '+(-2*A).toFixed(2)+' 30 0';
  for(var i=0;i<8;i++)d+=' t30 0';
  return d+' V220 H-60 Z';
}
/* Volume-keeping tilt. The old version just rotated the liquid about its resting surface, so a thin layer
   swung up the wall as a huge wedge (and could "spill" when nearly empty). Now the surface is shifted so the
   amount of liquid inside the glass stays the same at every angle: a little liquid pools in the low corner. */
var GX=[], GB=[];
(function(){
  for(var x=22.5;x<98;x+=1){
    var xx=x<=60?x:120-x, t=Math.sqrt(Math.max(0,(xx-22)/38));
    GX.push(x);GB.push(112+72*t-36*t*t);
  }
})();
function areaFor(y0,m){
  var s=0;
  for(var i=0;i<GX.length;i++){var d=GB[i]-(y0+m*(GX[i]-60));if(d>0)s+=d}
  return s;
}
function poolY(level,deg){
  var ys=yFor(level)+6, m=Math.tan(Math.abs(deg)*Math.PI/180);
  if(m<0.001)return ys;
  var A=areaFor(ys,0);
  if(A<1)return ys;
  var lo=-600, hi=600;
  for(var i=0;i<28;i++){var mid=(lo+hi)/2;if(areaFor(mid,m)>A)lo=mid;else hi=mid}
  return (lo+hi)/2;
}
/* A thin layer of liquid is shallow and heavily damped: ripples must stay small compared with its depth,
   and it should settle quickly instead of swinging like a full glass. */
function ampCap(){
  var depth=Math.max(0,BOTTOM-(yFor(lastLevel||0)+6));
  return Math.min(tilt.A,depth*0.1);
}
function paintLiquid(){
  var v1=$('wv1'), v2=$('wv2'), dy=0, Ae=ampCap();
  if(lastLevel!==null&&Math.abs(tilt.cur)>0.05)dy=poolY(lastLevel,tilt.cur)-(yFor(lastLevel)+6);
  v1.firstElementChild.setAttribute('d',waveD(6,Ae));
  v2.firstElementChild.setAttribute('d',waveD(8,Ae*0.7));
  v1.setAttribute('transform','translate('+(-(tilt.ph%60)).toFixed(2)+' 0)');
  v2.setAttribute('transform','translate('+(-60+((tilt.ph*0.7)%60)).toFixed(2)+' 0)');
  $('tilt-g').setAttribute('transform','translate(0 '+dy.toFixed(2)+') rotate('+(-tilt.cur).toFixed(2)+' 60 6)');
}
function liquidStep(ts){
  var dt=tilt.last?Math.min(0.032,(ts-tilt.last)/1000):0.016;
  tilt.last=ts;
  var fill=Math.min(1,(lastLevel||0)/FULL), k=60, c=reduce?18:7+9*(1-Math.sqrt(fill));
  tilt.vel+=(k*(tilt.target-tilt.cur)-c*tilt.vel)*dt;
  tilt.vel=Math.max(-400,Math.min(400,tilt.vel));
  tilt.cur+=tilt.vel*dt;
  var want=reduce?0:Math.min(4,Math.abs(tilt.vel)*0.05);
  tilt.A+=(want>tilt.A?0.25:Math.min(1,dt*(1.6+3*(1-Math.sqrt(fill)))))*(want-tilt.A);
  tilt.ph+=dt*(10+ampCap()*25);
  var active=Math.abs(tilt.target-tilt.cur)>0.02||Math.abs(tilt.vel)>0.2||tilt.A>0.02;
  if(!active){tilt.cur=tilt.target;tilt.vel=0;tilt.A=0;tilt.raf=0;tilt.last=0}
  paintLiquid();
  checkSpill();
  if(active)tilt.raf=requestAnimationFrame(liquidStep);
}
function liquidKick(){if(!tilt.raf){tilt.last=0;tilt.raf=requestAnimationFrame(liquidStep)}}
function excite(a){if(reduce)return;tilt.A=Math.max(tilt.A,a);liquidKick()}

/* Spill: when the high side of the surface reaches the rim, liquid pours out over the low side, the glass
   drains, then it refills with the same drops and rising liquid as logging a drink. Your caffeine data is
   never changed by this. */
function checkSpill(){
  if(reduce||spill.draining||lastLevel===null||lastLevel<5)return;
  var a=Math.abs(tilt.cur);
  if(!spill.armed){
    if(a<20&&Date.now()>spill.until)spill.armed=true;
    return;
  }
  if(a<8)return;
  /* it spills only when the pooled surface (plus a little slosh) reaches the rim at the low wall, 38 from centre */
  if(poolY(lastLevel,a)-Math.tan(a*Math.PI/180)*38<24)triggerSpill(tilt.cur>0?1:-1);
}
function spillDrops(dir,level){
  if(!Element.prototype.animate)return;
  var g=$('drops'), x0=60+dir*40, y0=8, n=Math.max(5,Math.min(16,Math.round(4+level/22)));
  for(var i=0;i<n;i++){(function(i){
    var c=document.createElementNS(SVGNS,'circle');
    c.setAttribute('cx',x0);c.setAttribute('cy',y0);c.setAttribute('r',3+Math.random()*3.5);
    c.setAttribute('fill','var(--caf)');c.style.opacity='0';
    g.appendChild(c);
    var vx=dir*(40+Math.random()*70), vy=-20+Math.random()*30, T=0.9+Math.random()*0.3, G=520, kf=[];
    for(var k=0;k<=8;k++){
      var t=k/8*T;
      kf.push({transform:'translate('+(vx*t).toFixed(1)+'px,'+(vy*t+0.5*G*t*t).toFixed(1)+'px)',opacity:1});
    }
    var a=c.animate(kf,{duration:T*1000,delay:i*45,easing:'linear',fill:'forwards'});
    a.onfinish=function(){c.remove()};
  })(i)}
}
function triggerSpill(dir){
  spill.draining=true;spill.armed=false;spill.until=Date.now()+4500;
  var level=lastLevel, liq=$('liquid');
  spillDrops(dir,level);
  excite(3);
  liq.style.transitionDuration='0.9s';liq.style.transitionDelay='0s';
  liq.style.transform='translateY('+yFor(level*0.25)+'px)';
  setTimeout(function(){
    liq.style.transitionDuration='';
    spill.draining=false;
    pendingDelay=650;
    render();
    pour(level,true);
  },1500);
}
function onMotion(e){
  var a=e.accelerationIncludingGravity;
  if(!a||a.x==null||a.y==null)return;
  tilt.got=true;
  if(!tilt.visible)return;
  if(!tilt.sgn&&Math.abs(a.y)>5)tilt.sgn=a.y>0?1:-1;
  if(!tilt.sgn)return;
  var ax=a.x*tilt.sgn, ay=a.y*tilt.sgn;
  if(tilt.pax!==null){
    var dax=ax-tilt.pax;
    if(Math.abs(dax)>0.4)tilt.vel+=Math.max(-300,Math.min(300,-dax*8));
  }
  tilt.pax=ax;
  var deg=Math.atan2(-ax,ay)*180/Math.PI;
  if(Math.hypot(ax,ay)<4||Math.abs(deg)>65)deg=0;
  tilt.target=Math.max(-80,Math.min(80,deg*1.5));
  liquidKick();
}
function tiltStop(){
  tilt.on=false;
  window.removeEventListener('devicemotion',onMotion);
  clearTimeout(tilt.timer);
  tilt.target=0;liquidKick();
}
/* iPhone Safari only grants motion access after a tap, so a refreshed page needs one. The hint below the
   status pill asks for that tap, and tapping the Now tab (or anywhere else) also counts. */
function tiltHint(){
  var h=$('tilt-hint'), DM=window.DeviceMotionEvent;
  if(!h)return;
  var needsTap=!!DM&&typeof DM.requestPermission==='function';
  h.hidden=!needsTap||tilt.on;
  if(tilt.denied){h.disabled=true;h.textContent='Motion is blocked. Allow it in Safari settings, then reload.'}
}
function tiltStart(){
  var DM=window.DeviceMotionEvent;
  if(!DM||tilt.on||tilt.asking||tilt.denied)return;
  var ask;
  tilt.asking=true;
  try{ask=typeof DM.requestPermission==='function'?DM.requestPermission():Promise.resolve('granted')}
  catch(e){tilt.asking=false;return}
  ask.then(function(r){
    tilt.asking=false;
    if(r!=='granted'){tilt.denied=true;tiltHint();return}
    tilt.on=true;tilt.got=false;tilt.sgn=0;
    window.addEventListener('devicemotion',onMotion);
    tiltHint();
  },function(){tilt.asking=false;tiltHint()});
}
