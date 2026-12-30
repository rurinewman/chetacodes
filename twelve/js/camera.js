/* Camera stream lifecycle (getUserMedia start/stop) */
/* ---------- camera ---------- */
function stopCam(){camOn=false;detector.stop();octx.clearRect(0,0,ov.width,ov.height);if(micSrc){try{micSrc.disconnect()}catch(e){}micSrc=null}if(stream){stream.getTracks().forEach(function(t){t.stop()});stream=null}vid.srcObject=null;app.dataset.cam='off'}
function startCam(){
 var msg=$('#homeMsg'),btn=$('#camStart');msg.textContent='';
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){msg.textContent='this view cannot use a camera. tap mode works anywhere.';return}
 btn.disabled=true;btn.textContent='starting camera…';
 var vOpts={facingMode:'user',width:{ideal:640},height:{ideal:480}};
 navigator.mediaDevices.getUserMedia({video:vOpts,audio:true}).catch(function(e){
  if(e&&(e.name==='NotFoundError'||e.name==='NotAllowedError'||e.name==='OverconstrainedError')){
   return navigator.mediaDevices.getUserMedia({video:vOpts,audio:false});
  }
  throw e;
 }).then(function(s){
  stream=s;vid.srcObject=stream;var p=vid.play();
  return(p&&p.then?p:Promise.resolve()).catch(function(){});
 }).then(function(){
  camOn=true;mode='camera';app.dataset.cam='on';$('#camTools').hidden=false;$('#tapIntro').hidden=true;$('#camOff').hidden=false;$('#testN').textContent='0';
  $('#runHint').textContent='pinch a grape to your mouth and bite (spacebar or + also works)';
  $('#mfill').style.width='0%';$('#mstate').textContent='loading tracker…';
  setState('setup');window.scrollTo(0,0);
  btn.disabled=false;btn.textContent='start camera';
  detector.init(function(txt){if(camOn&&state==='setup')$('#mstate').textContent=txt}).then(function(){
   if(!camOn)return;
   detector.resetCalibration();detector.resetRound();detector.start(vid);
   $('#mstate').textContent='calibrating resting face…';
  }).catch(function(err){
   if(!camOn)return;
   var hint=location.protocol==='file:'?' (open via http://localhost instead of file://)':'';
   $('#mstate').textContent='tracker failed: '+(err&&err.message||'error')+hint;
   toast('tracker failed to load — tap mode still works');
  });
 }).catch(function(e){
  btn.disabled=false;btn.textContent='start camera';
  var n=e&&e.name;
  msg.textContent=n==='NotFoundError'?'no camera found. tap mode works without one.':n==='NotAllowedError'?'camera blocked or unavailable here. if you just allowed it, tap start camera once more. otherwise use tap mode.':'the camera would not start ('+(n||'error')+'). tap mode works without it.';
 });
}
$('#camStart').addEventListener('click',startCam);
$('#tapMode').addEventListener('click',function(){stopCam();mode='tap';$('#camTools').hidden=true;$('#tapIntro').hidden=false;$('#camOff').hidden=true;$('#runHint').textContent='tap + (or the clock, or space) each time you swallow a grape';setState('setup')});
$('#camOff').addEventListener('click',function(){stopCam();setState('config')});

