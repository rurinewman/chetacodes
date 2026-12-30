/* Site shell, theme toggle, popups, fireworks sky & test hook */
/* ---------- site shell: hero, zoom, dock ---------- */
(function(){
 var stage=$('#stage'),board=$('#board');
 stage.addEventListener('click',function(){if(state==='home'){ac();combo=[];$('#lockMsg').textContent='';renderCombo();setState('lock')}});
 board.addEventListener('pointermove',function(e){if(state!=='home')return;var r=board.getBoundingClientRect(),nx=(e.clientX-r.left)/r.width-.5,ny=(e.clientY-r.top)/r.height-.5;stage.style.setProperty('--ry',(nx*14).toFixed(1)+'deg');stage.style.setProperty('--rx',(-ny*10).toFixed(1)+'deg')});
 board.addEventListener('pointerleave',function(){stage.style.setProperty('--rx','0deg');stage.style.setProperty('--ry','0deg')});
 $('#setBtn').addEventListener('click',function(){if(state==='home'){setState('config');setSet(true)}else if(state==='lock'||state==='config'||state==='setup')setSet(app.dataset.settings!=='open')});
 $('#sClose').addEventListener('click',function(){setSet(false)});
 var themeGrp=$('#themeGrp');
 function applyTheme(t,save){
  var dk=t==='dark';
  if(dk)document.documentElement.dataset.theme='dark';else delete document.documentElement.dataset.theme;
  var tm=$('#themeMeta');if(tm)tm.content=dk?'#121216':'#F4F4F1';
  if(themeGrp)themeGrp.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-checked',String(b.dataset.theme===(dk?'dark':'light')))});
  if(save){try{localStorage.setItem('twelve_theme',dk?'dark':'light')}catch(e){}}
 }
 if(themeGrp){
  applyTheme(document.documentElement.dataset.theme==='dark'?'dark':'light',false);
  themeGrp.addEventListener('click',function(e){var b=e.target.closest('button[data-theme]');if(b)applyTheme(b.dataset.theme,true)});
 }
 $('#back').addEventListener('click',function(){setSet(false);if(state==='setup'){if(camOn)stopCam();mode='camera';setState('config')}else if(state==='config'||state==='lock')setState('home')});
 if(location.protocol==='file:')$('#brand').setAttribute('href','../index.html');
 $('#brand').addEventListener('click',function(e){if(state==='config'||state==='lock'){e.preventDefault();setState('home')}else if(state!=='home'&&state!=='result'){e.preventDefault()}});
 var how=$('#how'),howBtn=$('#howBtn'),lbPop=$('#lbPop'),lbBtn=$('#lbBtn');
 howBtn.addEventListener('click',function(){lbPop.hidden=true;how.hidden=!how.hidden});
 lbBtn.addEventListener('click',function(){
  how.hidden=true;lbPop.hidden=!lbPop.hidden;
  if(!lbPop.hidden){
   var n=$('#lbPopNote');if(n)n.textContent=session?'signed in as '+session.displayName+' · your best score updates automatically.':'save a clock to get on the board.';
   loadLeaderboard();
  }
 });
 document.addEventListener('keydown',function(e){if(e.key==='Escape'){how.hidden=true;lbPop.hidden=true;setSet(false)}});
 document.addEventListener('pointerdown',function(e){
  if(!how.hidden&&!how.contains(e.target)&&!howBtn.contains(e.target))how.hidden=true;
  if(!lbPop.hidden&&!lbPop.contains(e.target)&&!lbBtn.contains(e.target))lbPop.hidden=true;
 });
})();
/* ---------- sky ---------- */
var cv=$('#sky'),cx=cv.getContext('2d'),W=0,H=0,fw=[],skyRaf=0;
function rs(){var dpr=Math.min(2,window.devicePixelRatio||1);cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;cx.setTransform(dpr,0,0,dpr,0,0);W=innerWidth;H=innerHeight}
addEventListener('resize',rs);rs();
var reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
function sky(){
 cx.clearRect(0,0,W,H);
 for(var j=fw.length-1;j>=0;j--){var p=fw[j];p.x+=p.vx;p.y+=p.vy;p.vy+=.04;p.vx*=.985;p.l-=.012;if(p.l<=0){fw.splice(j,1);continue}
  cx.fillStyle='hsla('+p.h+',85%,52%,'+p.l+')';cx.fillRect(p.x,p.y,2.4,2.4)}
 if(fw.length){skyRaf=requestAnimationFrame(sky)}else{skyRaf=0;cx.clearRect(0,0,W,H)}
}
function burst(n){
 if(reduce)return;
 for(var b=0;b<n;b++)setTimeout(function(){var x=W*(.15+Math.random()*.7),y=H*(.12+Math.random()*.35),h=[40,280,130][Math.floor(Math.random()*3)];
  for(var i=0;i<46;i++){var a=Math.random()*6.28,s=1+Math.random()*3;fw.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:1,h:h+Math.random()*30})}
  if(!skyRaf)skyRaf=requestAnimationFrame(sky)},b*300);
}

if(location.hash==='#test')window.__t={detector:detector,setKind:function(k){gKind=k;applyLook()},bite:function(){detector.triggerManual()},undo:function(){detector.undoLast()},go:function(){startRound(performance.now()+200,true)},state:function(){return state},round:function(){return round},finish:finish};
