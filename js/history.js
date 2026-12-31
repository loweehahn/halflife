function drawLog(now){
  var cut=now-7*24*HOUR;
  var list=state.entries.filter(function(e){return e.t>cut}).sort(function(a,b){return b.t-a.t});
  var ul=$('log');
  openLi=null;drag=null;
  if(!list.length){ul.innerHTML='<li class="empty">Nothing logged in the last 7 days. Go to the Now tab and tap a drink to add one.</li>';return}
  ul.innerHTML=list.map(function(e){
    var d=new Date(e.t), id=esc(e.id), lbl=esc(e.name)+' at '+hm(d);
    if(e.id===editingId)return editRow(e);
    return '<li class="swipe" data-id="'+id+'">'+
      '<div class="acts"><button class="a-edit ed" type="button" tabindex="-1" data-id="'+id+'" aria-label="Edit '+lbl+'">Edit</button><button class="a-del del" type="button" tabindex="-1" aria-label="Delete '+lbl+'">Delete</button></div>'+
      '<div class="face" role="button" tabindex="0" aria-label="Edit '+esc(e.name)+', '+Math.round(e.mg)+' milligrams, '+dayWord(d)+' '+hm(d)+'">'+
      '<div class="lmain"><div class="n">'+esc(e.name)+'</div><div class="t">'+dayWord(d)+' '+hm(d)+'</div></div><span class="m">'+Math.round(e.mg)+' mg</span><span class="chev" aria-hidden="true">&#8250;</span></div></li>';
  }).join('');
}

/* swipe left on a drink to reveal Edit and Delete, as in iOS Mail and Reminders: a short swipe opens the
   buttons, a long swipe deletes. Tapping the row itself edits it. Every delete can be undone for a few seconds. */
var SW=160, lastDeleted=null, toastTimer=0;
function setX(li,x){
  li.querySelector('.face').style.transform=x?'translateX('+x+'px)':'';
  li.querySelector('.acts').style.width=Math.max(SW,-x)+'px';
}
function closeSwipe(li){if(!li)return;li.classList.remove('open','dragging');setX(li,0);if(openLi===li)openLi=null}
function openSwipe(li){
  if(openLi&&openLi!==li)closeSwipe(openLi);
  li.classList.remove('dragging');li.classList.add('open');setX(li,-SW);openLi=li;
}
function showToast(msg){
  $('toast-msg').textContent=msg;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(function(){$('toast').hidden=true;lastDeleted=null},6000);
}
function removeEntry(id){
  var i=-1;state.entries.forEach(function(x,k){if(x.id===id)i=k});
  if(i<0)return;
  var gone=state.entries.splice(i,1)[0];
  lastDeleted=gone;editingId=null;
  save();render();drawLog(Date.now());
  $('live').textContent='Drink deleted';
  showToast(gone.name+' deleted');
}
function undoDelete(){
  if(!lastDeleted)return;
  state.entries.push(lastDeleted);
  $('live').textContent=lastDeleted.name+' restored';
  lastDeleted=null;$('toast').hidden=true;clearTimeout(toastTimer);
  save();render();drawLog(Date.now());
}
function deleteRowAnimated(li){
  var id=li.getAttribute('data-id');
  if(reduce||!li.animate){removeEntry(id);return}
  li.classList.add('leaving');li.classList.remove('open','dragging');
  li.querySelector('.face').style.transform='translateX(-110%)';
  li.querySelector('.acts').style.width='100%';
  setTimeout(function(){
    li.style.height=li.offsetHeight+'px';
    void li.offsetHeight;
    li.style.height='0';li.style.minHeight='0';
    setTimeout(function(){removeEntry(id)},230);
  },240);
}
function initSwipe(){
  var ul=$('log'), moved=false;
  ul.addEventListener('pointerdown',function(e){
    var face=e.target.closest('.face');
    if(!face||(e.pointerType==='mouse'&&e.button!==0))return;
    var li=face.parentNode;
    if(openLi&&openLi!==li)closeSwipe(openLi);
    drag={li:li,face:face,id:e.pointerId,x0:e.clientX,y0:e.clientY,start:li===openLi?-SW:0,x:li===openLi?-SW:0,locked:false,lastX:e.clientX,lastT:e.timeStamp,v:0};
  });
  ul.addEventListener('pointermove',function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var dx=e.clientX-drag.x0, dy=e.clientY-drag.y0;
    if(!drag.locked){
      if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.2){
        drag.locked=true;drag.li.classList.add('dragging');
        try{drag.face.setPointerCapture(e.pointerId)}catch(err){}
      }else if(Math.abs(dy)>8){drag=null;return}
      else return;
    }
    var x=drag.start+dx, w=drag.li.offsetWidth;
    if(x>0)x=x/4;
    if(x<-w)x=-w;
    var dt=e.timeStamp-drag.lastT;
    if(dt>0)drag.v=(e.clientX-drag.lastX)/dt;
    drag.lastX=e.clientX;drag.lastT=e.timeStamp;
    drag.x=x;setX(drag.li,x);
  });
  function finish(e,cancelled){
    if(!drag||e.pointerId!==drag.id)return;
    var d=drag; drag=null;
    if(!d.locked)return;
    moved=true;setTimeout(function(){moved=false},0);
    var w=d.li.offsetWidth, x=d.x;
    d.li.classList.remove('dragging');
    if(cancelled){d.start?openSwipe(d.li):closeSwipe(d.li);return}
    if(x<-w*0.6||(x<-SW&&d.v<-1.2)){deleteRowAnimated(d.li);return}
    if(x<-SW/2||d.v<-0.5&&x<-20)openSwipe(d.li);else closeSwipe(d.li);
  }
  ul.addEventListener('pointerup',function(e){finish(e,false)});
  ul.addEventListener('pointercancel',function(e){finish(e,true)});
  ul.addEventListener('click',function(e){
    var face=e.target.closest('.face');
    if(!face)return;
    if(moved){e.stopPropagation();return}
    var li=face.parentNode;
    if(li.classList.contains('open')){closeSwipe(li);e.stopPropagation();return}
    if(openLi)closeSwipe(openLi);
    editingId=li.getAttribute('data-id');drawLog(Date.now());
    var f=$('ed-type');if(f)f.focus();
    e.stopPropagation();
  },true);
  ul.addEventListener('keydown',function(e){
    var face=e.target.closest&&e.target.closest('.face');
    if(!face||e.target!==face)return;
    var li=face.parentNode;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();editingId=li.getAttribute('data-id');drawLog(Date.now());var f=$('ed-type');if(f)f.focus()}
    else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeEntry(li.getAttribute('data-id'))}
  });
  document.addEventListener('pointerdown',function(e){
    if(openLi&&!e.target.closest('li.swipe.open'))closeSwipe(openLi);
  });
  $('toast-undo').addEventListener('click',undoDelete);
}
function toLocal(t){
  var d=new Date(t);
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+hm(d);
}
function editRow(e){
  var known=DRINKS.some(function(d){return d.n===e.name});
  var opts=DRINKS.map(function(d){return '<option value="'+esc(d.n)+'"'+(d.n===e.name?' selected':'')+'>'+esc(d.n)+'</option>'}).join('');
  return '<li class="editing" data-id="'+esc(e.id)+'"><div class="edit-grid">'+
    '<div class="field"><label for="ed-type">Drink</label><select id="ed-type">'+opts+'<option value="__custom"'+(known?'':' selected')+'>Other</option></select></div>'+
    '<div class="field" id="ed-name-wrap"'+(known?' hidden':'')+'><label for="ed-name">Name</label><input type="text" id="ed-name" value="'+esc(e.name)+'"></div>'+
    '<div class="field"><label for="ed-mg">Caffeine, mg</label><input type="number" id="ed-mg" min="1" max="1000" inputmode="numeric" value="'+Math.round(e.mg)+'"></div>'+
    '<div class="field"><label for="ed-when">Date and time</label><input type="datetime-local" id="ed-when" value="'+toLocal(e.t)+'"></div>'+
    '<div class="edit-actions"><button class="btn primary save" type="button">Save</button><button class="btn cancel" type="button">Cancel</button><button class="btn danger del" type="button">Delete</button></div>'+
    '</div></li>';
}
