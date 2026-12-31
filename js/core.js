var KEY='halflife.v1', RAMP=0, HOUR=3600000;
var DRINKS=[
  {n:'Americano',d:'double shot',mg:125},
  {n:'Cafe latte',d:'double shot',mg:125},
  {n:'Kopi O kosong',d:'kopitiam cup',mg:100},
  {n:'Drip coffee',d:'1 cup',mg:95},
  {n:'Black tea',d:'1 cup',mg:47},
  {n:'Kopiko',d:'1 candy',mg:25}
];
var TABS=['now','chart','history','sleep'];
var DEF={hl:5,bed:'23:00',thr:50,lim:400,tilt:false};
var state={entries:[],settings:Object.assign({},DEF)};

function $(id){return document.getElementById(id)}
function pad(n){return (n<10?'0':'')+n}
function hm(d){return pad(d.getHours())+':'+pad(d.getMinutes())}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function dayWord(d){
  var n=new Date(), s=function(x){return x.toDateString()};
  if(s(d)===s(n))return 'Today';
  var y=new Date(n);y.setDate(y.getDate()-1);if(s(d)===s(y))return 'Yesterday';
  var t=new Date(n);t.setDate(t.getDate()+1);if(s(d)===s(t))return 'Tomorrow';
  return d.toLocaleDateString('en-GB',{weekday:'short'});
}
function dur(ms){
  var m=Math.round(ms/60000);if(m<1)return 'now';
  var h=Math.floor(m/60),r=m%60;
  return (h?h+' h ':'')+(r||!h?r+' min':'');
}
function clean(s){return s.trim()}

/* storage */
function load(){
  try{
    var raw=localStorage.getItem(KEY);
    if(raw){
      var o=JSON.parse(raw);
      if(o&&Array.isArray(o.entries))state.entries=o.entries.filter(function(e){return e&&isFinite(e.t)&&isFinite(e.mg)});
      if(o&&o.settings)state.settings=Object.assign({},DEF,o.settings);
      return true;
    }
  }catch(e){}
  return false;
}
function save(){
  var cut=Date.now()-7*24*HOUR;
  state.entries=state.entries.filter(function(e){return e.t>cut});
  try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}
}

/* model */
function levelAt(t){
  var hl=+state.settings.hl||5, s=0;
  for(var i=0;i<state.entries.length;i++){
    var e=state.entries[i], dt=(t-e.t)/HOUR;
    if(dt<0)continue;
    s+=e.mg*(RAMP>0?Math.min(1,dt/RAMP):1)*Math.pow(0.5,Math.max(0,dt-RAMP)/hl);
  }
  return s;
}
function nextBed(now){
  var p=String(state.settings.bed||'23:00').split(':'), d=new Date(now);
  d.setHours(+p[0]||0,+p[1]||0,0,0);
  if(d.getTime()<=now)d.setDate(d.getDate()+1);
  return d.getTime();
}
function clearTime(now){
  var thr=+state.settings.thr, last=0;
  state.entries.forEach(function(e){if(e.t<=now&&e.t>last)last=e.t});
  var start=Math.max(now,last+RAMP*HOUR);
  for(var t=start;t<=now+48*HOUR;t+=5*60000){if(levelAt(t)<=thr)return t}
  return null;
}
function latestCup(now,bed,mg){
  var thr=+state.settings.thr, hl=+state.settings.hl||5, ex=levelAt(bed);
  if(ex>=thr)return {none:true};
  var room=thr-ex;
  if(room>=mg)return {any:true};
  var el=RAMP+hl*Math.log2(mg/room);
  var T=bed-el*HOUR;
  if(T<=now)return {none:true};
  return {t:T};
}
