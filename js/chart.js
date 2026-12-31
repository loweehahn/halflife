/* The chart opens on the usual window (6 hours back to bedtime and beyond) at its right-hand end,
   and scrolls left as far as the oldest kept drink. viewT is the time at the left edge once the user
   has scrolled away; null means stay at the latest. */
var viewT=null, chartScale=null;
function redrawChart(){var now=Date.now(), bed=nextBed(now);drawChart(now,bed,levelAt(bed))}
function onChartScroll(){
  var el=$('chart-scroll'), c=chartScale;
  if(!c||!el.clientWidth)return;
  viewT=el.scrollLeft>=el.scrollWidth-el.clientWidth-2?null:c.t0+el.scrollLeft/c.k;
}
function drawChart(now,bed,atBed){
  var el=$('chart-scroll'), vis=el.clientWidth;
  if(!vis)return; /* hidden tab: drawn when it is shown */
  var H=Math.max(240,Math.min(300,Math.round(vis*0.45))),ml=16,mr=16,mt=26,mb=32,ph=H-mt-mb,AX=34;
  var from=now-6*HOUR, t1=Math.max(now+18*HOUR,bed+HOUR);
  t1=Math.min(t1,now+24*HOUR);
  var oldest=from;
  state.entries.forEach(function(e){if(e.t-HOUR<oldest)oldest=e.t-HOUR});
  var t0=Math.max(oldest,now-7*24*HOUR);
  var k=(vis-ml-mr)/(t1-from), W=Math.round(ml+mr+(t1-t0)*k);
  chartScale={t0:t0-ml/k,k:k};
  var thr=+state.settings.thr, STEP=10*60000, pts=[], peak=0, t;
  for(t=t0;t<=t1;t+=STEP){var v=levelAt(t);pts.push([t,v]);if(v>peak)peak=v}
  var ymax=Math.max(100,Math.ceil(Math.max(peak,thr*2)*1.1/50)*50);
  var gstep=ymax>400?100:50;
  function X(t){return ml+(t-t0)*k}
  function Y(v){return mt+ph*(1-v/ymax)}
  var g='', yl='';
  for(var v=0;v<=ymax;v+=gstep){
    g+='<line class="grid-l" x1="0" x2="'+(W-mr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/>';
    yl+='<text x="'+(AX-6)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+v+'</text>';
  }
  var every=k*3*HOUR<40?6:3;
  var firstTick=new Date(t0);firstTick.setMinutes(0,0,0);
  var tk=firstTick.getTime()+HOUR;
  for(;tk<t1;tk+=HOUR){
    var d=new Date(tk), h=d.getHours();
    if(h%every!==0)continue;
    var day=h===0;
    g+='<line class="grid-l" x1="'+X(tk)+'" x2="'+X(tk)+'" y1="'+(day?mt:mt+ph)+'" y2="'+(mt+ph+5)+'"/>';
    g+='<text x="'+X(tk)+'" y="'+(H-10)+'" text-anchor="middle"'+(day?' style="fill:var(--ink)"':'')+'>'+(day?d.toLocaleDateString('en-GB',{weekday:'short'})+' '+d.getDate():pad(h)+':00')+'</text>';
  }
  var past=pts.filter(function(p){return p[0]<=now}), fut=pts.filter(function(p){return p[0]>=now});
  function path(a){return a.map(function(p,i){return (i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)}).join(' ')}
  var area=path(pts)+' L'+X(pts[pts.length-1][0]).toFixed(1)+' '+Y(0)+' L'+X(pts[0][0]).toFixed(1)+' '+Y(0)+' Z';
  var out='<svg class="chart" width="'+W+'" height="'+H+'" role="img" aria-label="Estimated caffeine level in mg, past drinks through to bedtime and beyond">';
  out+=g;
  out+='<path d="'+area+'" fill="var(--caf)" opacity=".16"/>';
  out+='<line x1="0" x2="'+(W-mr)+'" y1="'+Y(thr)+'" y2="'+Y(thr)+'" stroke="var(--good)" stroke-width="1.5" stroke-dasharray="6 4"/>';
  out+='<path d="'+path(past)+'" fill="none" stroke="var(--caf)" stroke-width="2.5" stroke-linejoin="round"/>';
  out+='<path d="'+path(fut)+'" fill="none" stroke="var(--caf)" stroke-width="2.5" stroke-dasharray="2 5" stroke-linecap="round"/>';
  /* now */
  var nx=X(now), cur=levelAt(now);
  out+='<line x1="'+nx+'" x2="'+nx+'" y1="'+mt+'" y2="'+(mt+ph)+'" stroke="var(--ink)" stroke-width="1" opacity=".5"/>';
  out+='<text x="'+(nx-5)+'" y="'+(mt-9)+'" text-anchor="end" style="fill:var(--ink)">Now '+hm(new Date(now))+'</text>';
  out+='<circle cx="'+nx+'" cy="'+Y(cur)+'" r="5" fill="var(--caf)" stroke="var(--surface)" stroke-width="2"/>';
  /* bed */
  var bx=X(bed), anchor=bx>W-90?'end':'start', off=anchor==='end'?-5:5;
  out+='<line x1="'+bx+'" x2="'+bx+'" y1="'+mt+'" y2="'+(mt+ph)+'" stroke="var(--sleep)" stroke-width="1.5" stroke-dasharray="4 4"/>';
  out+='<text x="'+(bx+off)+'" y="'+(mt-9)+'" text-anchor="'+anchor+'" style="fill:var(--sleep)">Bed '+esc(state.settings.bed)+'</text>';
  out+='<circle cx="'+bx+'" cy="'+Y(atBed)+'" r="5" fill="var(--sleep)" stroke="var(--surface)" stroke-width="2"/>';
  var lx=bx>W-90?bx-9:bx+9;
  out+='<text x="'+lx+'" y="'+(Y(atBed)-9)+'" text-anchor="'+(bx>W-90?'end':'start')+'" style="fill:var(--ink)">'+Math.round(atBed)+' mg</text>';
  /* drinks */
  state.entries.forEach(function(e){
    if(e.t<t0||e.t>t1)return;
    out+='<g><title>'+esc(e.name)+', '+Math.round(e.mg)+' mg at '+hm(new Date(e.t))+'</title><circle cx="'+X(e.t)+'" cy="'+(mt+ph)+'" r="5" fill="var(--surface)" stroke="var(--caf)" stroke-width="2"/></g>';
  });
  out+='</svg>';
  var keep=viewT;
  el.innerHTML=out;
  el.scrollLeft=keep===null?el.scrollWidth:(keep-chartScale.t0)*k;
  viewT=keep;
  $('chart-y').innerHTML='<svg class="chart chart-axis" width="'+AX+'" height="'+H+'" aria-hidden="true">'+yl+
    '<text x="'+(AX+6)+'" y="'+(Y(thr)-5)+'" style="fill:var(--good)">'+thr+' mg sleep threshold</text></svg>';
}
