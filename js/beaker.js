/* beaker */
var FULL=400, TOP=14, BOTTOM=148, pendingDelay=0, editingId=null, shown=0, rafId=0, openLi=null, drag=null;
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function yFor(mg){return BOTTOM-Math.min(1,mg/FULL)*(BOTTOM-TOP)}
function buildTicks(){
  var h='';
  for(var v=50;v<=FULL;v+=50){
    var y=yFor(v);
    h+='<line class="tick" x1="22" x2="'+(v%100===0?32:28)+'" y1="'+y+'" y2="'+y+'"/>';
    if(v%100===0)h+='<text x="17" y="'+(y+3)+'" text-anchor="end">'+v+'</text>';
  }
  $('ticks').innerHTML=h;
}
var lastLevel=null, spill={draining:false,armed:true,until:0};
function updateBeaker(cur,thr,delay){
  if(spill.draining)return;
  var liq=$('liquid');
  if(lastLevel!==null&&Math.abs(cur-lastLevel)>1)setTimeout(function(){excite(1.2)},delay+200);
  lastLevel=cur;
  liq.style.transitionDelay=delay+'ms';
  liq.style.transform='translateY('+yFor(cur)+'px)';
  var y=yFor(thr);
  $('thr-line').setAttribute('y1',y);$('thr-line').setAttribute('y2',y);
}
function tweenNum(target,delay){
  var el=$('now-mg'), from=shown;
  cancelAnimationFrame(rafId);
  if(reduce||Math.abs(target-from)<1){shown=target;el.textContent=Math.round(target);return}
  var start=null, dur=1100;
  function step(ts){
    if(start===null)start=ts+delay;
    var p=Math.max(0,Math.min(1,(ts-start)/dur)), e=1-Math.pow(1-p,3);
    shown=from+(target-from)*e;
    el.textContent=Math.round(shown);
    if(p<1)rafId=requestAnimationFrame(step);
  }
  rafId=requestAnimationFrame(step);
}
var SVGNS='http://www.w3.org/2000/svg';
function pour(mg,quiet){
  if(!Element.prototype.animate)return;
  var n=Math.max(3,Math.min(8,Math.ceil(mg/20))), g=$('drops');
  var surface=yFor(levelAt(Date.now())), dist=Math.max(30,surface+18);
  if(!quiet)floatLabel(mg);
  for(var i=0;i<n;i++){(function(i){
    var cx=53+Math.random()*14;
    var c=document.createElementNS(SVGNS,'circle');
    c.setAttribute('cx',cx);c.setAttribute('cy',-18);c.setAttribute('r',4.5+Math.random()*2.5);
    c.setAttribute('fill','var(--caf)');c.setAttribute('stroke','var(--surface)');c.setAttribute('stroke-width','1.5');c.style.opacity='0';
    g.appendChild(c);
    var a=c.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY('+dist+'px)',opacity:1}],{duration:650,delay:i*140,easing:'cubic-bezier(.5,0,1,.6)',fill:'both'});
    a.onfinish=function(){c.remove();ripple(cx,surface);excite(1.8);if(i===n-1)bubbles(surface)};
  })(i)}
}
function ripple(cx,y){
  var e=document.createElementNS(SVGNS,'ellipse');
  e.setAttribute('cx',cx);e.setAttribute('cy',y);e.setAttribute('rx',5);e.setAttribute('ry',1.6);
  e.setAttribute('fill','none');e.setAttribute('stroke','#fff');e.setAttribute('stroke-width','1.5');
  e.style.transformBox='fill-box';e.style.transformOrigin='center';
  $('drops').appendChild(e);
  var a=e.animate([{transform:'scale(1)',opacity:.9},{transform:'scale(5,2.2)',opacity:0}],{duration:650,easing:'ease-out'});
  a.onfinish=function(){e.remove()};
}
function floatLabel(mg){
  var host=document.querySelector('.gauge-text');if(!host)return;
  var s=document.createElement('span');s.className='float-mg';s.textContent='+'+Math.round(mg)+' mg';
  host.appendChild(s);
  var a=s.animate([{transform:'translateY(6px)',opacity:0},{transform:'translateY(-6px)',opacity:1,offset:.25},{transform:'translateY(-30px)',opacity:0}],{duration:1800,easing:'ease-out'});
  a.onfinish=function(){s.remove()};
}
function bubbles(surface){
  var g=$('bubbles'), depth=Math.max(10,BOTTOM-surface-6);
  for(var i=0;i<7;i++){
    var c=document.createElementNS(SVGNS,'circle');
    c.setAttribute('cx',30+Math.random()*60);c.setAttribute('cy',depth+6);c.setAttribute('r',1.5+Math.random()*2);
    c.setAttribute('fill','#fff');c.setAttribute('opacity','.7');
    g.appendChild(c);
    var a=c.animate([{transform:'translateY(0)',opacity:.8},{transform:'translateY('+(-depth)+'px)',opacity:0}],{duration:900+Math.random()*700,delay:i*70,easing:'ease-out'});
    a.onfinish=(function(c){return function(){c.remove()}})(c);
  }
}
