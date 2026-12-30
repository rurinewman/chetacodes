/* Web Audio sound effects (tick, bell, pop, thud) & toggle */
/* ---------- sound ---------- */
var AC=null,sfxDest=null,micSrc=null,soundOn=true;
function ensureAC(){
 try{
  if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)()}
  if(AC.state==='suspended'){AC.resume().catch(function(){})}
  if(!sfxDest&&AC.createMediaStreamDestination){sfxDest=AC.createMediaStreamDestination()}
  return AC;
 }catch(e){return null}
}
function ac(){return soundOn?ensureAC():null}
function tone(f,t,d,g,type){
 var c=ensureAC();if(!c)return;
 var o=c.createOscillator(),v=c.createGain();
 o.type=type||'sine';o.frequency.value=f;
 v.gain.setValueAtTime(0,c.currentTime+t);
 v.gain.linearRampToValueAtTime(g,c.currentTime+t+.01);
 v.gain.exponentialRampToValueAtTime(.0001,c.currentTime+t+d);
 o.connect(v);
 if(soundOn)v.connect(c.destination);
 if(sfxDest&&recState&&recState.active)v.connect(sfxDest);
 o.start(c.currentTime+t);o.stop(c.currentTime+t+d+.05);
}
function bell(){tone(660,0,1.2,.16);tone(1320,0,.8,.06);tone(1980,0,.4,.03)}
function pop(){tone(520,0,.14,.14,'triangle');tone(780,.05,.14,.12,'triangle')}
function tickS(){tone(1200,0,.05,.05,'square')}
function thud(){tone(110,0,.25,.2,'sine')}
$('#snd').addEventListener('click',function(){soundOn=!soundOn;if(soundOn){ensureAC();pop()}this.setAttribute('aria-pressed',soundOn);var l=soundOn?'Sound on':'Sound off';this.setAttribute('aria-label',l);this.title=l});

