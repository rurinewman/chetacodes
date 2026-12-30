/* Supabase RPC client & saved clock (name + 4-grape combo) */
/* ---------- saved clock (name + 4-grape combo via Supabase) ---------- */
var SB_URL='https://cdlullmtgcosmpvnwzdl.supabase.co';
var SB_KEY='sb_publishable_brikglGKCW1eu3WWube7qQ_EngKm97H';
var session=null,combo=[],syncTimer=0,armIsMidnight=false;
var GRAPE_META={
 g:{src:IMG.green.src,filter:'',label:'green grape'},
 r:{src:IMG.red.src,filter:'',label:'red grape'},
 p:{src:IMG.purple.src,filter:'',label:'purple grape'}
};
function sbRpc(fn,body){
 return fetch(SB_URL+'/rest/v1/rpc/'+fn,{
  method:'POST',
  headers:{'Content-Type':'application/json','apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY},
  body:JSON.stringify(body)
 }).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d&&d.message||'request failed');return d})});
}
function updateSavedBar(){
 var bar=$('#savedBar'),who=$('#savedWho'),sw=$('#switchClk'),svLk=$('#saveClkLk');
 var show=!!(session&&(state==='config'||state==='setup'||state==='armed'));
 if(bar)bar.hidden=!show;
 if(svLk)svLk.hidden=!!session;
 if(show&&who){who.innerHTML='';var b=document.createElement('b');b.textContent=session.displayName;who.appendChild(b);who.appendChild(document.createTextNode("'s clock"))}
 if(sw)sw.hidden=(state==='armed');
}
function syncClock(armedVal){
 if(!session)return Promise.resolve();
 if(typeof armedVal==='boolean')session.armed=armedVal;
 var st=$('#savedState');if(st)st.textContent='saving…';
 return sbRpc('twelve_save_clock',{
  p_name:session.name,p_combo:session.combo,p_plate:plate,p_theme:theme,p_grape:gKind,p_armed:!!session.armed
 }).then(function(res){
  if(res&&res.ok){if(st)st.textContent=session.armed?'armed ✓':'saved ✓'}
  else{if(st)st.textContent='sync error'}
 }).catch(function(){if(st)st.textContent='offline'});
}
function queueSync(){
 if(!session)return;
 clearTimeout(syncTimer);
 var st=$('#savedState');if(st)st.textContent='saving…';
 syncTimer=setTimeout(function(){syncClock()},260);
}
function renderCombo(){
 $$('#comboPlates .pslot').forEach(function(slot,i){
  var ch=combo[i];
  slot.classList.toggle('filled',!!ch);
  slot.classList.toggle('next',i===combo.length);
  if(ch){
   var cur=slot.firstElementChild;
   if(!cur||cur.dataset.ch!==ch){
    slot.innerHTML='';
    var im=document.createElement('img');im.src=GRAPE_META[ch].src;im.alt=GRAPE_META[ch].label;im.dataset.ch=ch;
    if(GRAPE_META[ch].filter)im.style.filter=GRAPE_META[ch].filter;
    slot.appendChild(im);
   }
  }else{slot.innerHTML=''}
 });
 $('#comboUndo').hidden=combo.length===0;
 $('#comboClear').hidden=combo.length===0;
}
(function initComboUI(){
 $('#pickG').src=GRAPE_META.g.src;
 $('#pickR').src=GRAPE_META.r.src;$('#pickR').style.filter=GRAPE_META.r.filter;
 $('#pickP').src=GRAPE_META.p.src;
 var lastN=lsGet('twelve.name');if(lastN)$('#clkName').value=lastN;
 $$('#comboPicks .gpick').forEach(function(btn){
  btn.addEventListener('click',function(){
   if(combo.length>=4)return;
   combo.push(btn.dataset.pick);pop();$('#lockMsg').textContent='';renderCombo();
  });
 });
 $$('#comboPlates .pslot').forEach(function(slot){
  slot.addEventListener('click',function(){
   var idx=+slot.dataset.slot;
   if(idx<combo.length){combo.splice(idx,1);$('#lockMsg').textContent='';renderCombo()}
  });
 });
 $('#comboUndo').addEventListener('click',function(){if(combo.length){combo.pop();$('#lockMsg').textContent='';renderCombo()}});
 $('#comboClear').addEventListener('click',function(){combo=[];$('#lockMsg').textContent='';renderCombo()});
 function submitLock(){
  var nm=($('#clkName').value||'').trim(),msg=$('#lockMsg'),btn=$('#unlockBtn');
  if(!nm){msg.textContent='enter your name first.';$('#clkName').focus();return}
  if(combo.length<4){msg.textContent='pick 4 grapes for your combo.';return}
  var cstr=combo.join('');
  msg.textContent='';btn.disabled=true;btn.textContent='checking…';
  sbRpc('twelve_open_clock',{p_name:nm,p_combo:cstr,p_plate:plate,p_theme:theme,p_grape:gKind}).then(function(res){
   btn.disabled=false;btn.textContent='open / save my clock';
   if(!res||!res.ok){
    if(res&&res.error==='wrong_combo'){
     msg.textContent='that name uses a different grape combo — try again or add a nickname.';
     var pl=$('#comboPlates');pl.classList.remove('shake');void pl.offsetWidth;pl.classList.add('shake');thud();
    }else{msg.textContent='could not open clock. please check your name & combo.'}
    return;
   }
   var c=res.clock;
   lsSet('twelve.name',c.display_name);
   session={name:nm,combo:cstr,displayName:c.display_name,armed:!!c.armed};
   theme=THEMES.hasOwnProperty(c.theme)?c.theme:'classic';
   gKind=(c.grape==='green'||c.grape==='purple'||c.grape==='red')?c.grape:'green';
   lsSet('twelve.plate',c.plate);lsSet('twelve.theme',theme);lsSet('twelve.grape',gKind);
   $$('[data-g]').forEach(function(x){x.setAttribute('aria-checked',x.dataset.g===gKind)});
   buildFace(c.plate);
   var stEl=$('#savedState');if(stEl)stEl.textContent=c.armed?'armed ✓':'saved ✓';
   if(c.armed){
    mode='tap';armIsMidnight=true;arm(nextMid().getTime(),true);
    toast('welcome back, '+c.display_name+' — armed for midnight');
   }else{
    setState('config');
    toast(res.created?'clock saved for '+c.display_name+'!':'welcome back, '+c.display_name+'!');
   }
  }).catch(function(){
   btn.disabled=false;btn.textContent='open / save my clock';
   msg.textContent='could not reach the server — you can skip and use this device.';
  });
 }
 $('#unlockBtn').addEventListener('click',submitLock);
 $('#clkName').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();submitLock()}});
 $('#skipLock').addEventListener('click',function(){$('#lockMsg').textContent='';setState('config')});
 $('#openCust').addEventListener('click',function(){setSet(true)});
 $('#saveClkLk').addEventListener('click',function(){combo=[];$('#lockMsg').textContent='';renderCombo();setState('lock')});
 $('#switchClk').addEventListener('click',function(){if(camOn)stopCam();combo=[];$('#lockMsg').textContent='';renderCombo();setState('lock')});
 renderCombo();
})();
function say(b,s){$('#sayBig').textContent=b||'';$('#saySub').textContent=s||'';var q=$('#sayBig2');if(q)q.textContent=b||''}
function toast(t){var e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(function(){e.classList.remove('on')},1600)}
function live(t){$('#live').textContent=t}

