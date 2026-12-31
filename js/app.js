/* render */
function render(){
  var now=Date.now(), S=state.settings, thr=+S.thr, lim=+S.lim;
  var cur=levelAt(now), bed=nextBed(now), atBed=levelAt(bed);

  var delay=pendingDelay; pendingDelay=0;
  tweenNum(cur,delay);
  updateBeaker(cur,thr,delay);
  var st=$('status');
  var cls=cur<=thr?'good':(cur<=thr*2?'warn':'bad');
  st.className='pill '+cls;
  st.textContent=cls==='good'?'Clear to sleep':(cls==='warn'?'Winding down':'Well caffeinated');

  var ct=clearTime(now), facts=[];
  var bcls=atBed<=thr?'good':(atBed<=thr*2?'warn':'bad');
  facts.push({c:bcls,k:'At bedtime ('+esc(S.bed)+')',v:Math.round(atBed)+' mg',s:atBed<=thr?'Under your '+thr+' mg threshold':'Over by '+Math.round(atBed-thr)+' mg'});
  if(ct===null)facts.push({c:'bad',k:'Under threshold from',v:'Not soon',s:'More than 48 hours away'});
  else if(ct<=now+60000&&cur<=thr)facts.push({c:'good',k:'Under threshold from',v:'Now',s:'You are below '+thr+' mg'});
  else facts.push({c:cls,k:'Under threshold from',v:hm(new Date(ct)),s:dayWord(new Date(ct))+', in '+dur(ct-now)});
  var lc=latestCup(now,bed,95);
  if(lc.any)facts.push({c:'good',k:'Latest 95 mg cup',v:'Any time',s:'Still under threshold at bedtime'});
  else if(lc.none)facts.push({c:'bad',k:'Latest 95 mg cup',v:'None',s:'Another cup would keep you over at bedtime'});
  else facts.push({c:'good',k:'Latest 95 mg cup',v:hm(new Date(lc.t)),s:dayWord(new Date(lc.t))+', in '+dur(lc.t-now)});
  $('facts').innerHTML=facts.map(function(f){
    return '<div class="fact '+f.c+'"><span class="dot"></span><div class="ft"><div class="k">'+f.k+'</div><div class="s">'+esc(f.s)+'</div></div><div class="v">'+esc(f.v)+'</div></div>';
  }).join('');

  drawChart(now,bed,atBed);
  if(!editingId&&!openLi&&!drag)drawLog(now);

  var since=now-24*HOUR, tot=0;
  state.entries.forEach(function(e){if(e.t>since&&e.t<=now)tot+=e.mg});
  $('total-mg').textContent=Math.round(tot)+' mg';
  $('total-of').textContent='of '+lim+' mg';
  var pct=Math.min(100,tot/lim*100), bar=$('total-bar');
  bar.style.width=pct+'%';
  bar.className=tot>lim?'bad':(tot>lim*0.75?'warn':'');
  $('total-note').textContent=tot>lim?'Over your daily limit by '+Math.round(tot-lim)+' mg.':(Math.round(lim-tot)+' mg left before your limit.');  }

/* tabs */
function showTab(name,focus){
  if(TABS.indexOf(name)<0)return;
  TABS.forEach(function(n){
    var on=n===name, t=$('tab-'+n);
    t.setAttribute('aria-selected',on?'true':'false');
    t.tabIndex=on?0:-1;
    $('panel-'+n).hidden=!on;
  });
  if(focus)$('tab-'+name).focus();
  if(name==='chart')redrawChart();
  if(window.scrollY>0)window.scrollTo(0,0);
  tilt.visible=(name==='now');
  if(!tilt.visible){tilt.target=0;liquidKick()}
}
function tabFromHash(){
  var h=(location.hash||'').replace('#','');
  return TABS.indexOf(h)>=0?h:null;
}

/* actions */
function uid(){return 'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
/* iPhone Safari draws an empty time field as a blank grey pill, so the field always shows a time:
   the current time, kept up to date until the user picks their own. */
var whenTouched=false, dateTouched=false;
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function daysAgo(n){var d=new Date();d.setDate(d.getDate()-n);return d}
function syncWhen(){
  var now=new Date(), el=$('when-date');
  if(!whenTouched)$('when').value=hm(now);
  el.min=ymd(daysAgo(6));el.max=ymd(now);
  /* a time later than now, with no date picked, means yesterday */
  if(!dateTouched)el.value=ymd(daysAgo($('when').value>hm(now)?1:0));
}
function resetWhen(){whenTouched=false;dateTouched=false;$('when').setCustomValidity('');syncWhen()}
/* returns null, and says why, if the picked date and time cannot be logged */
function pickTime(){
  syncWhen();
  var now=Date.now(), el=$('when');
  if(!whenTouched&&!dateTouched)return now;
  var t=new Date($('when-date').value+'T'+el.value).getTime(), msg='';
  if(t>now+60000)msg='That time has not happened yet.';
  else if($('when-date').value<$('when-date').min)msg='Drinks can only be logged for the last 7 days.';
  if(!msg)return t;
  el.setCustomValidity(msg);el.reportValidity();$('live').textContent=msg;
  return null;
}
function add(name,mg){
  var t=pickTime();
  if(t===null)return false;
  state.entries.push({id:uid(),t:t,mg:mg,name:name});
  editingId=null;
  var br=$('beaker').getBoundingClientRect(), off=br.top<0||br.bottom>(window.innerHeight||800);
  if(off){try{$('beaker').scrollIntoView({behavior:'smooth',block:'center'})}catch(e){}}
  pendingDelay=off?1100:650;
  save();render();
  setTimeout(function(){pour(mg)},off?500:0);
  $('live').textContent='Logged '+name+', '+mg+' milligrams, at '+hm(new Date(t));
  resetWhen();
  return true;
}

function init(){
  load();
  state.entries=state.entries.filter(function(e){return !e.ex});
  save();
  var s=state.settings;
  $('hl').value=s.hl;$('bed').value=s.bed;$('thr').value=s.thr;$('lim').value=s.lim;
  $('hl-out').textContent=s.hl+' h';

  TABS.forEach(function(n,i){
    $('tab-'+n).addEventListener('click',function(){
      showTab(n);
      if(n==='now')tiltStart();
      try{if(location.hash!=='#'+n)location.hash=n}catch(e){}
    });
  });
  $('tab-now').parentNode.addEventListener('keydown',function(e){
    var i=TABS.indexOf((document.activeElement.id||'').replace('tab-',''));
    if(i<0)return;
    var j=null;
    if(e.key==='ArrowRight')j=(i+1)%TABS.length;
    else if(e.key==='ArrowLeft')j=(i+TABS.length-1)%TABS.length;
    else if(e.key==='Home')j=0;
    else if(e.key==='End')j=TABS.length-1;
    if(j===null)return;
    e.preventDefault();showTab(TABS[j],true);
    try{location.hash=TABS[j]}catch(x){}
  });
  window.addEventListener('hashchange',function(){var n=tabFromHash();if(n)showTab(n)});
  var first=tabFromHash();if(first&&first!=='now')showTab(first);

  $('presets').innerHTML=DRINKS.map(function(d,i){
    return '<button class="preset" type="button" data-i="'+i+'"><b>'+esc(d.n)+'</b><span>'+d.mg+' mg &middot; '+esc(d.d)+'</span></button>';
  }).join('');
  $('presets').addEventListener('click',function(e){
    var b=e.target.closest('.preset');if(!b)return;
    var d=DRINKS[+b.getAttribute('data-i')];add(d.n,d.mg);
  });
  $('custom').addEventListener('submit',function(e){
    e.preventDefault();
    var mg=Math.round(+$('c-mg').value);
    if(!(mg>0)){$('c-mg').focus();$('live').textContent='Enter the caffeine amount in milligrams.';return}
    if(!add(clean($('c-name').value)||'Custom drink',mg))return;
    $('c-name').value='';$('c-mg').value='';
  });
  $('when').addEventListener('input',function(){whenTouched=true;this.setCustomValidity('');syncWhen()});
  $('when').addEventListener('change',function(){whenTouched=!!this.value;syncWhen()});
  $('when-date').addEventListener('change',function(){dateTouched=!!this.value;$('when').setCustomValidity('');syncWhen()});
  $('when-now').addEventListener('click',resetWhen);
  initSwipe();
  syncWhen();
  setInterval(syncWhen,15000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)syncWhen()});
  $('log').addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('del')){
      var li=b.closest('li');
      if(li.classList.contains('swipe'))deleteRowAnimated(li);
      else removeEntry(li.getAttribute('data-id'));
    }else if(b.classList.contains('ed')){
      editingId=b.getAttribute('data-id');drawLog(Date.now());
      var f=$('ed-type');if(f)f.focus();
    }else if(b.classList.contains('cancel')){
      editingId=null;drawLog(Date.now());
    }else if(b.classList.contains('save')){
      var eid=b.closest('li').getAttribute('data-id');
      var entry=state.entries.filter(function(x){return x.id===eid})[0];
      if(!entry){editingId=null;drawLog(Date.now());return}
      var sel=$('ed-type').value;
      var mg=Math.round(+$('ed-mg').value);
      var t=new Date($('ed-when').value).getTime();
      if(!(mg>0)){$('ed-mg').focus();return}
      if(!isFinite(t)){$('ed-when').focus();return}
      entry.name=sel==='__custom'?(clean($('ed-name').value)||'Custom drink'):sel;
      entry.mg=mg;entry.t=t;entry.ex=false;
      editingId=null;save();render();drawLog(Date.now());
      $('live').textContent='Saved '+entry.name+' at '+hm(new Date(t));
    }
  });
  $('log').addEventListener('change',function(e){
    if(e.target.id!=='ed-type')return;
    var v=e.target.value, custom=v==='__custom';
    $('ed-name-wrap').hidden=!custom;
    if(!custom){
      var d=DRINKS.filter(function(x){return x.n===v})[0];
      if(d)$('ed-mg').value=d.mg;
    }
  });
  function setting(id,key,fmt){
    $(id).addEventListener('input',function(){
      var v=this.value;
      if(key==='bed'){if(!v)return;state.settings.bed=v}
      else{var n=parseFloat(v);if(!isFinite(n))return;state.settings[key]=n}
      if(fmt)fmt();
      save();render();
    });
  }
  setting('hl','hl',function(){$('hl-out').textContent=state.settings.hl+' h'});
  setting('bed','bed');setting('thr','thr');setting('lim','lim');
  /* tilt is always on. iPhone Safari only allows the motion permission after a tap, so ask on the first tap. */
  var DM=window.DeviceMotionEvent;
  if(DM){
    if(typeof DM.requestPermission==='function'){
      tiltHint();
      tiltStart();
      $('tilt-hint').addEventListener('click',function(){tiltStart()});
      document.addEventListener('click',function ask(e){
        if(tilt.on||tilt.denied){document.removeEventListener('click',ask);return}
        /* not on a field: the alert would open over its picker and leave the field stuck */
        if(e.target.closest&&e.target.closest('input,select,textarea,label'))return;
        tiltStart();
      });
    }else tiltStart();
  }
  $('chart-scroll').addEventListener('scroll',onChartScroll,{passive:true});
  window.addEventListener('resize',redrawChart);
  buildTicks();
  paintLiquid();
  render();
  setInterval(render,30000);
}
init();
