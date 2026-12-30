/* 60-second round loop, tap/camera input, results & midnight arm */
/* ---------- round ---------- */
var raf=0;
function startRound(t0,pre){
 round={t0:t0,pre:pre,eaten:[],year:nextMid().getFullYear(),done:false};
 for(var i=0;i<12;i++){$('#gp'+i).className.baseVal='gp'}
 detector.resetRound();
 setState('run');setHand(0,false);$('#hCount').textContent='0';$('#hTime').textContent='60.0';$('#hPace').textContent='';$('#hPace').classList.remove('late');
 $('#cue').setAttribute('opacity',0);
 startRecording();
 cancelAnimationFrame(raf);raf=requestAnimationFrame(runFrame);
}
var lastSec=-9;
function runFrame(){
 if(!round||round.done)return;
 var now=performance.now(),el_=(now-round.t0)/1000;
 if(el_<0){
  var c=Math.ceil(-el_);$('#hTime').textContent='60.0';
  if(c!==lastSec){lastSec=c;if(c<=3){tickS();say(String(c),'get a grape ready')}else say('get ready','')}
  setHand(0,true)
 }else{
  if(lastSec!==-1){lastSec=-1;bell();say('go','twelve grapes, one lap');$('#hand').classList.add('cont');showCue()}
  var left=Math.max(0,60-el_);
  $('#hTime').textContent=left.toFixed(1);setHand(el_*6,true);
  var exp=Math.floor(el_/5),dd=round.eaten.length-exp,pc=$('#hPace');
  if(dd>0){pc.textContent=dd+' ahead';pc.classList.remove('late')}else if(dd===0){pc.textContent='on pace';pc.classList.remove('late')}else{pc.textContent=(-dd)+' behind';pc.classList.add('late')}
  if(el_>=60){finish(false);return}
 }
 raf=requestAnimationFrame(runFrame)}
function showCue(){var n=round.eaten.length,c=$('#cue');if(n>=12){c.setAttribute('opacity',0);return}var p=gpos(n);c.setAttribute('cx',p[0]);c.setAttribute('cy',p[1]);c.setAttribute('opacity',.9)}
function addGrape(t){
 if(!round||round.done||state!=='run')return;
 var el_=(t-round.t0)/1000;if(el_<0)return;
 var i=round.eaten.length;if(i>=12)return;
 var sweet=el_<=5*(i+1)+0.001;round.eaten.push({t:el_,sweet:sweet});
 var g=$('#gp'+i);g.className.baseVal='gp '+(sweet?'sweet':'tart');
 pop();var f=$('#ringflash');f.classList.remove('on');void f.getBoundingClientRect();f.classList.add('on');
 $('#hCount').textContent=round.eaten.length;showCue();
 say('grape '+(i+1),el_.toFixed(1)+'s · '+(sweet?'on time':'a little late'));live('grape '+(i+1)+' of 12')}
function removeGrapeUI(){
 if(!round||round.done||state!=='run'||!round.eaten.length)return;
 var i=round.eaten.length-1;round.eaten.pop();$('#gp'+i).className.baseVal='gp';$('#hCount').textContent=round.eaten.length;showCue();say('undone','grape '+(i+1)+' put back')}
function crunchHint(){thud();toast('counted. that would be a grape.')}
$('#plus').addEventListener('click',function(){if(state==='run'&&round&&!round.done&&(performance.now()-round.t0)>=0)detector.triggerManual()});
$('#minus').addEventListener('click',function(){if(state==='run'&&round&&!round.done)detector.undoLast()});
$('#stage').addEventListener('pointerdown',function(){if(state==='run'&&mode==='tap'&&round&&!round.done&&(performance.now()-round.t0)>=0)detector.triggerManual()});
document.addEventListener('keydown',function(e){
 if(state!=='run'||!round||round.done||(performance.now()-round.t0)<0)return;
 if(e.repeat||e.target&&e.target.tagName==='BUTTON')return;
 if(e.key==='Enter'||(e.code==='Space'&&!detector.isRunning)){e.preventDefault();detector.triggerManual()}
});
function finish(all){
 if(!round||round.done)return;round.done=true;cancelAnimationFrame(raf);
 stopRecording(false);
 setState('finale');$('#cue').setAttribute('opacity',0);
 if(all){bell();setTimeout(bell,350);say('Happy '+round.year,'twelve in '+round.eaten[11].t.toFixed(1)+' seconds');burst(3)}
 else{thud();say('time','the minute is up')}
 setTimeout(showResult,all?2600:1800)}

function showResult(){
 if(!round)return;var e=round.eaten,sw=0,i,rs=[];
 for(i=0;i<12;i++){var k=i<e.length?(e[i].sweet?'sweet':'tart'):'miss';if(k==='sweet')sw++;rs.push(k)}
 var fin=e.length===12;
 var finSec=fin?e[11].t:null;
 $('#rEyebrow').textContent='twelve grapes · '+round.year;
 $('#rScore').textContent=sw;
 $('#rTime').textContent=fin?'twelve grapes in '+e[11].t.toFixed(1)+' seconds':e.length+' of 12 grapes in 60 seconds';
 $('#rVerdict').textContent=verdictFor(sw);
 var dots=$('#rDots'),ml=$('#rMonths');dots.innerHTML='';ml.innerHTML='';
 rs.forEach(function(k,j){var d=document.createElement('i');d.className=k;dots.appendChild(d);
  var li=document.createElement('li');li.className=k;li.innerHTML='<b>'+(j+1)+'</b>'+(j<e.length?e[j].t.toFixed(1)+'s':'missed');ml.appendChild(li)});
 setState('result');
 if(recState.url){$('#recWrap').hidden=false;$('#resultUI').classList.add('has-rec');$('#recVid').play().catch(function(){})}
 window.scrollTo(0,0);round.res={rs:rs,sw:sw,fin:fin};
 submitScoreForRound(sw,e.length,finSec,round.year)}
$('#copy').addEventListener('click',function(){
 var r=round&&round.res;if(!r)return;
 var g=r.rs.map(function(k){return k==='sweet'?'🍇':k==='tart'?'🟢':'⬛'}).join('');
 var txt='twelve '+round.year+': '+r.sw+'/12 on time'+(r.fin?' in '+round.eaten[11].t.toFixed(1)+'s':'')+'\n'+g.slice(0,24)+'\n'+g.slice(24)+'\nby chetacodes';
 var c=$('#copied');
 function fb(){var t=document.createElement('textarea');t.className='manual';t.value=txt;t.readOnly=true;c.innerHTML='';c.appendChild(t);t.focus();t.select();c.dataset.m=1}
 try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(function(){c.textContent='copied.'},fb)}else fb()}catch(e){fb()}});
$('#again').addEventListener('click',function(){$('#copied').textContent='';stopRoundUI();setState(camOn||mode==='tap'?'setup':'config')});
function stopRoundUI(){stopRecording(true);clearRecUrl();round=null;detector.resetRound();say('','');for(var i=0;i<12;i++){$('#gp'+i).className.baseVal='gp'}setHand(0,false);$('#cue').setAttribute('opacity',0)}
$('#go').addEventListener('click',function(){ac();startRound(performance.now()+3000,true)});
$('#quit').addEventListener('click',function(){if(round)round.done=true;cancelAnimationFrame(raf);stopRoundUI();setState(camOn||mode==='tap'?'setup':'config')});

/* ---------- midnight arm ---------- */
var armTarget=0,armTimer=0,wl=null;
function arm(target,skipSync){
 ac();armTarget=target;setState('armed');
 try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(function(l){wl=l},function(){})}catch(e){}
 clearInterval(armTimer);armTimer=setInterval(armedTick,100);armedTick();
 if(armIsMidnight&&!skipSync)syncClock(true)}
function armedTick(){
 var left=armTarget-Date.now();say(fmtCd(left),'until the bells');
 if(left<=0){clearInterval(armTimer);try{if(wl)wl.release()}catch(e){}
  if(armIsMidnight){armIsMidnight=false;syncClock(false)}
  var lag=Date.now()-armTarget;startRound(performance.now()-lag,false);lastSec=-9}}
function disarm(){
 clearInterval(armTimer);try{if(wl)wl.release()}catch(e){}say('','');
 if(armIsMidnight){armIsMidnight=false;syncClock(false)}
 setState(camOn?'setup':'config')}
$('#arm').addEventListener('click',function(){if(!camOn)mode='tap';armIsMidnight=true;arm(nextMid().getTime(),false)});
$('#demo').addEventListener('click',function(){if(!camOn)mode='tap';armIsMidnight=false;arm(Date.now()+10000,true)});
$('#disarm').addEventListener('click',disarm);


