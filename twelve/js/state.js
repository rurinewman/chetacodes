/* App state machine, FLIP clock transition & settings drawer */
/* ---------- state ---------- */
var state='home',tempoMs=5000,camOn=false,stream=null,mode='camera',round=null;
function setSet(o){app.dataset.settings=o?'open':'closed';var t=$('#setBtn');if(t)t.setAttribute('aria-pressed',o)}
var TITLES={lock:'Your Clock',config:'1. Set the Table',setup:'2. Get Ready',armed:'3. Waiting for Midnight',run:'Go!',finale:'Done!'};
var stageAnim=null;
function setState(s){
 var prev=state,st=$('#stage'),noMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
 var first=(!noMotion&&prev!==s&&prev!=='result'&&s!=='result'&&st&&st.animate)?st.getBoundingClientRect():null;
 if(stageAnim){stageAnim.cancel();stageAnim=null;delete app.dataset.flying}
 state=s;app.dataset.state=s;if(s!=='lock'&&s!=='config'&&s!=='setup')setSet(false);
 var t=$('#ptitle');if(t)t.textContent=TITLES[s]||'';
 updateSavedBar();
 if(s!=='home'){st.style.setProperty('--rx','0deg');st.style.setProperty('--ry','0deg')}
 if(first&&first.width>0){
  var last=st.getBoundingClientRect();
  if(last.width>0){
   var dx=(first.left+first.width/2)-(last.left+last.width/2),dy=(first.top+first.height/2)-(last.top+last.height/2),sc=first.width/last.width;
   if(Math.abs(dx)>1||Math.abs(dy)>1||Math.abs(sc-1)>.01){
    var base=matchMedia('(max-width:899px)').matches?'':'translate(-50%,-50%) ';
    app.dataset.flying='1';
    stageAnim=st.animate([
     {transform:base+'translate3d('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px,0) scale('+sc.toFixed(4)+')'},
     {transform:base+'translate3d(0,0,0) scale(1)'}
    ],{duration:680,easing:'cubic-bezier(.22,1,.36,1)'});
    var done=function(){stageAnim=null;delete app.dataset.flying};
    stageAnim.onfinish=done;stageAnim.oncancel=done;
   }
  }
 }
}

