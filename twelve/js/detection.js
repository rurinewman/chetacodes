/* MediaPipe Face + Hand grape-eating detector & overlay */
/* ---------- MediaPipe face + hand eating detector ---------- */
const UPPER_LIP=13,LOWER_LIP=14,LEFT_CORNER=61,RIGHT_CORNER=291,FACE_LEFT=234,FACE_RIGHT=454,WRIST=0,THUMB_TIP=4,INDEX_TIP=8,MIDDLE_MCP=9;
function dist2D(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function getBlendshapeScore(blendshapes,name){
 if(!blendshapes||!blendshapes.length||!blendshapes[0].categories)return 0;
 const cat=blendshapes[0].categories.find(function(c){return c.categoryName===name});
 return cat?cat.score:0;
}

class GrapeEatingDetector{
 constructor(options={}){
  this.maxGrapes=options.maxGrapes??12;
  this.cooldownMs=options.cooldownMs??650;
  this.minCooldownMs=options.minCooldownMs??380;
  this.manualCooldownMs=options.manualCooldownMs??200;
  this.biteWindowMs=options.biteWindowMs??2500;
  this.biteHoldMs=options.biteHoldMs??55;
  this.baseHandDist=options.baseHandDist??0.09;
  this.pinchThreshold=options.pinchThreshold??0.065;
  this.sensitivity=options.sensitivity??1.0;
  this.baselineSamplesTarget=options.baselineSamplesTarget??20;

  this.onGrapeEaten=options.onGrapeEaten??(()=>{});
  this.onGrapeUndone=options.onGrapeUndone??(()=>{});
  this.onComplete=options.onComplete??(()=>{});
  this.onStatus=options.onStatus??(()=>{});
  this.canTriggerManual=options.canTriggerManual??(()=>true);

  this.faceLandmarker=null;
  this.handLandmarker=null;
  this.isInitialized=false;
  this._initPromise=null;

  this.videoEl=null;
  this.rafId=null;
  this.isRunning=false;
  this.lastVideoTime=-1;

  this.cvState='idle';
  this.approachStartMs=0;
  this.biteHoldStartMs=0;
  this.biteStartMs=0;
  this.sawMouthClosed=false;
  this.sawHandExit=false;
  this.lastEatMs=0;

  this.baselineSamples=[];
  this.baselineJawOpen=0.04;
  this.calibrated=false;

  this.eatenTimestamps=[];

  this._handleKeyDown=(e)=>{
   if(e.code==='Space'&&!e.repeat&&(!e.target||e.target.tagName!=='BUTTON')&&this.canTriggerManual()){
    e.preventDefault();
    this.triggerManual();
   }
  };
  this._loop=()=>{
   if(!this.isRunning||!this.videoEl)return;
   if(this.videoEl.readyState>=2&&this.videoEl.currentTime!==this.lastVideoTime&&this.faceLandmarker&&this.handLandmarker){
    this.lastVideoTime=this.videoEl.currentTime;
    this._processFrame(performance.now());
   }
   this.rafId=requestAnimationFrame(this._loop);
  };
 }

 async init(onProgress){
  if(this.isInitialized)return;
  if(this._initPromise)return this._initPromise;
  const step=onProgress||(()=>{});
  const withTimeout=(p,ms,label)=>Promise.race([
   p,
   new Promise((_,rej)=>setTimeout(()=>rej(new Error(label+' timed out')),ms))
  ]);
  this._initPromise=(async()=>{
   const MP_VER='0.10.14';
   step('loading vision runtime…');
   const mp=await withTimeout(
    import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+MP_VER+'/vision_bundle.mjs'),
    15000,'runtime download'
   );
   step('initializing wasm…');
   const vision=await withTimeout(
    mp.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+MP_VER+'/wasm'),
    15000,'wasm setup'
   );
   const loadPair=async(delegate)=>{
    step('loading face model ('+delegate.toLowerCase()+')…');
    const face=await withTimeout(
     mp.FaceLandmarker.createFromOptions(vision,{
      baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate},
      runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true
     }),
     20000,'face model'
    );
    step('loading hand model ('+delegate.toLowerCase()+')…');
    const hand=await withTimeout(
     mp.HandLandmarker.createFromOptions(vision,{
      baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate},
      runningMode:'VIDEO',numHands:2
     }),
     20000,'hand model'
    );
    return[face,hand];
   };
   let face,hand;
   try{[face,hand]=await loadPair('GPU')}
   catch(_){[face,hand]=await loadPair('CPU')}
   this.faceLandmarker=face;
   this.handLandmarker=hand;
   this.isInitialized=true;
  })().catch((err)=>{this._initPromise=null;throw err});
  return this._initPromise;
 }

 start(videoEl){
  if(!this.isInitialized)throw new Error('Call await detector.init() before start().');
  this.videoEl=videoEl;
  this.isRunning=true;
  this.lastVideoTime=-1;
  this.cvState='idle';
  this.approachStartMs=0;
  this.biteHoldStartMs=0;
  this.biteStartMs=0;
  this.sawMouthClosed=false;
  this.sawHandExit=false;
  window.addEventListener('keydown',this._handleKeyDown);
  this._loop();
 }

 stop(){
  this.isRunning=false;
  if(this.rafId!==null){cancelAnimationFrame(this.rafId);this.rafId=null}
  window.removeEventListener('keydown',this._handleKeyDown);
 }

 resetRound(){
  this.eatenTimestamps=[];
  this.cvState='idle';
  this.approachStartMs=0;
  this.biteHoldStartMs=0;
  this.biteStartMs=0;
  this.sawMouthClosed=false;
  this.sawHandExit=false;
  this.lastEatMs=0;
 }

 resetCalibration(){
  this.baselineSamples=[];
  this.baselineJawOpen=0.04;
  this.calibrated=false;
 }

 setSensitivity(value){
  this.sensitivity=Math.max(0.5,Math.min(2.0,value));
 }

 triggerManual(){
  this._registerEat('manual',performance.now());
 }

 undoLast(){
  if(this.eatenTimestamps.length===0)return;
  this.eatenTimestamps.pop();
  this.onGrapeUndone(this.eatenTimestamps.length);
 }

 getCount(){
  return this.eatenTimestamps.length;
 }

 _registerEat(source,nowMs){
  if(this.eatenTimestamps.length>=this.maxGrapes)return;
  const minGap=source==='cv'?this.cooldownMs:this.manualCooldownMs;
  if(nowMs-this.lastEatMs<minGap)return;
  this.lastEatMs=nowMs;
  this.eatenTimestamps.push(nowMs);
  const count=this.eatenTimestamps.length;
  this.onGrapeEaten(count,source,nowMs);
  if(this.eatenTimestamps.length>=this.maxGrapes){
   this.onComplete(this.eatenTimestamps.length,[...this.eatenTimestamps]);
  }
 }

 _processFrame(nowMs){
  const faceResult=this.faceLandmarker.detectForVideo(this.videoEl,nowMs);
  const handResult=this.handLandmarker.detectForVideo(this.videoEl,nowMs);
  const faces=faceResult.faceLandmarks||[];
  const hands=handResult.landmarks||[];
  const shapes=faceResult.faceBlendshapes||[];

  let jawOpen=getBlendshapeScore(shapes,'jawOpen');
  const mouthClose=getBlendshapeScore(shapes,'mouthClose');
  const mouthPucker=getBlendshapeScore(shapes,'mouthPucker');
  const smileL=getBlendshapeScore(shapes,'mouthSmileLeft');
  const smileR=getBlendshapeScore(shapes,'mouthSmileRight');
  const isSmilingWide=(smileL+smileR)/2>0.55;

  if(!shapes.length&&faces.length){
   const f0=faces[0];
   const mouthWidth=dist2D(f0[LEFT_CORNER],f0[RIGHT_CORNER]);
   if(mouthWidth>0)jawOpen=dist2D(f0[UPPER_LIP],f0[LOWER_LIP])/mouthWidth;
  }

  if(!this.calibrated&&faces.length){
   this.baselineSamples.push(jawOpen);
   if(this.baselineSamples.length>=this.baselineSamplesTarget){
    const sum=this.baselineSamples.reduce(function(a,b){return a+b},0);
    this.baselineJawOpen=sum/this.baselineSamples.length;
    this.calibrated=true;
   }
  }

  const jawDelta=Math.max(0,jawOpen-this.baselineJawOpen);
  const openThresh=0.22/this.sensitivity;
  const closeThresh=0.1/this.sensitivity;
  const isMouthOpen=!isSmilingWide&&jawDelta>=openThresh;
  const isMouthClosed=jawDelta<=closeThresh||mouthClose>0.35||mouthPucker>0.45;

  let minHandDist=Infinity;
  let isPinching=false;
  let depthRatio=0;
  let isDepthValid=true;
  let mouthWidth=0;
  let faceWidth=0;
  const sensScale=0.65+0.35*this.sensitivity;
  let innerRad=this.baseHandDist*0.65*sensScale;
  let outerRad=innerRad*1.9;
  const maxDepthRatio=0.95+(this.sensitivity-1.0)*0.18;

  if(faces.length){
   const f=faces[0];
   mouthWidth=dist2D(f[LEFT_CORNER],f[RIGHT_CORNER]);
   faceWidth=dist2D(f[FACE_LEFT],f[FACE_RIGHT]);
   if(mouthWidth>0.01){
    innerRad=Math.max(0.025,Math.min(0.14,mouthWidth*0.8*sensScale));
    outerRad=innerRad*1.9;
   }
   if(hands.length){
    const mouthCenter={x:(f[UPPER_LIP].x+f[LOWER_LIP].x)/2,y:(f[UPPER_LIP].y+f[LOWER_LIP].y)/2};
    let bestPalm=0;
    for(const hd of hands){
     const thumb=hd[THUMB_TIP],index=hd[INDEX_TIP];
     const dMin=Math.min(dist2D(thumb,mouthCenter),dist2D(index,mouthCenter));
     if(dMin<minHandDist){
      minHandDist=dMin;
      bestPalm=dist2D(hd[WRIST],hd[MIDDLE_MCP]);
     }
     if(dist2D(thumb,index)<=this.pinchThreshold)isPinching=true;
    }
    if(faceWidth>0.02&&bestPalm>0){
     depthRatio=bestPalm/faceWidth;
     isDepthValid=depthRatio<=maxDepthRatio;
    }
   }
  }

  const isHandInMouth=minHandDist<=innerRad;
  const isHandApproaching=minHandDist<=outerRad;
  const depthBlocked=isHandApproaching&&!isDepthValid;
  let holdProgress=0;

  if(this.cvState==='cooldown'){
   const dtCool=nowMs-this.lastEatMs;
   if(dtCool>=this.cooldownMs||(!isHandApproaching&&dtCool>=this.minCooldownMs)){
    this.cvState='idle';this.biteHoldStartMs=0;
   }
  }else if(this.cvState==='idle'){
   this.biteHoldStartMs=0;
   if(isHandApproaching&&isDepthValid&&(isPinching||isHandInMouth)){
    this.cvState='approaching';this.approachStartMs=nowMs;
    if(isHandInMouth&&isMouthOpen){this.biteHoldStartMs=nowMs}
   }
  }else if(this.cvState==='approaching'){
   if(nowMs-this.approachStartMs>this.biteWindowMs||!isHandApproaching){
    this.cvState='idle';this.biteHoldStartMs=0;
   }else if(isHandInMouth&&isDepthValid&&isMouthOpen){
    if(!this.biteHoldStartMs)this.biteHoldStartMs=nowMs;
    holdProgress=Math.min(1,(nowMs-this.biteHoldStartMs)/this.biteHoldMs);
    if(nowMs-this.biteHoldStartMs>=this.biteHoldMs){
     this.cvState='bite';
     this.biteStartMs=nowMs;
     this.sawMouthClosed=false;
     this.sawHandExit=false;
     this.biteHoldStartMs=0;
    }
   }else{
    this.biteHoldStartMs=0;
   }
  }else if(this.cvState==='bite'){
   if(nowMs-this.biteStartMs>this.biteWindowMs){
    this.cvState='idle';this.sawMouthClosed=false;this.sawHandExit=false;
   }else{
    if(isMouthClosed||(!isHandInMouth&&jawDelta<0.16/this.sensitivity))this.sawMouthClosed=true;
    if(!isHandInMouth||!isPinching)this.sawHandExit=true;
    if(this.sawMouthClosed&&this.sawHandExit){
     this.cvState='cooldown';
     this.sawMouthClosed=false;
     this.sawHandExit=false;
     this._registerEat('cv',nowMs);
    }
   }
  }

  this.onStatus({
   cvState:this.cvState,
   calibrated:this.calibrated,
   calibrationProgress:Math.min(1,this.baselineSamples.length/this.baselineSamplesTarget),
   baselineJawOpen:this.baselineJawOpen,
   jawDelta,isMouthOpen,isMouthClosed,isSmilingWide,isPinching,
   isHandNear:isHandInMouth,isHandInMouth,isHandApproaching,
   innerRad,outerRad,depthRatio,maxDepthRatio,isDepthValid,depthBlocked,holdProgress,
   minHandDist,faces,hands
  });
 }
}

var ov=$('#ov'),octx=ov.getContext('2d'),vid=$('#vid'),showMask=true;
function drawOverlay(s){
 var cw=ov.width,ch=ov.height;
 octx.clearRect(0,0,cw,ch);
 if(!showMask||!camOn||!vid.videoWidth)return;
 var vw=vid.videoWidth,vh=vid.videoHeight,sc=Math.max(cw/vw,ch/vh),ox=(cw-vw*sc)/2,oy=(ch-vh*sc)/2;
 function pt(lm){return[ox+lm.x*vw*sc,oy+lm.y*vh*sc]}
 if(s.faces&&s.faces.length){
  var f=s.faces[0],u=pt(f[UPPER_LIP]),lo=pt(f[LOWER_LIP]);
  var mx=(u[0]+lo[0])/2,my=(u[1]+lo[1])/2;
  var scale=Math.min(vw,vh)*sc;
  var outR=(s.outerRad||0.11)*scale;
  var inR=(s.innerRad||0.06)*scale;
  octx.save();
  // Outer approaching zone (dashed)
  octx.beginPath();octx.arc(mx,my,outR,0,Math.PI*2);
  octx.setLineDash([4,5]);
  octx.lineWidth=1.5;
  octx.strokeStyle=s.depthBlocked?'rgba(220,90,90,.65)':s.cvState==='approaching'?'rgba(242,216,160,.85)':'rgba(255,255,255,.4)';
  octx.stroke();
  octx.setLineDash([]);
  // Inner lip bite zone (solid when active)
  octx.beginPath();octx.arc(mx,my,inR,0,Math.PI*2);
  octx.lineWidth=2.4;
  octx.strokeStyle=s.depthBlocked?'rgba(220,90,90,.9)':s.cvState==='bite'||s.holdProgress>0?'#B3C94F':s.cvState==='cooldown'?'#9b72d6':s.isSmilingWide?'rgba(255,255,255,.3)':s.isHandInMouth?'#F2D8A0':'rgba(255,255,255,.78)';
  octx.stroke();
  octx.fillStyle=s.isMouthOpen?'#B3C94F':'#fff';
  octx.beginPath();octx.arc(u[0],u[1],3.5,0,Math.PI*2);octx.arc(lo[0],lo[1],3.5,0,Math.PI*2);octx.fill();
  octx.restore();
 }
 if(s.hands&&s.hands.length){
  for(var i=0;i<s.hands.length;i++){
   var hd=s.hands[i],th=pt(hd[THUMB_TIP]),ix=pt(hd[INDEX_TIP]);
   var pinched=dist2D(hd[THUMB_TIP],hd[INDEX_TIP])<=detector.pinchThreshold;
   octx.save();
   octx.beginPath();octx.moveTo(th[0],th[1]);octx.lineTo(ix[0],ix[1]);
   octx.lineWidth=2.2;octx.strokeStyle=s.depthBlocked?'rgba(220,90,90,.9)':pinched?'#B3C94F':'rgba(242,216,160,.85)';octx.stroke();
   octx.fillStyle=s.depthBlocked?'rgba(220,90,90,.9)':pinched?'#B3C94F':'#F2D8A0';
   octx.beginPath();octx.arc(th[0],th[1],4.5,0,Math.PI*2);octx.arc(ix[0],ix[1],4.5,0,Math.PI*2);octx.fill();
   octx.restore();
  }
 }
}

var detector=new GrapeEatingDetector({
 maxGrapes:12,
 sensitivity:1.0,
 canTriggerManual:function(){return state==='run'&&round&&!round.done&&(performance.now()-round.t0)>=0},
 onGrapeEaten:function(count,source,nowMs){
  if(state==='setup'){
   detector.eatenTimestamps.pop();
   if(source==='cv'){var n=$('#testN');n.textContent=(+n.textContent)+1;crunchHint()}
   return;
  }
  if(state==='run'&&round&&!round.done){
   if((nowMs-round.t0)<0){detector.eatenTimestamps.pop();return}
   addGrape(nowMs);
   return;
  }
  detector.eatenTimestamps.pop();
 },
 onGrapeUndone:function(){
  if(state==='run'&&round&&!round.done)removeGrapeUI();
 },
 onComplete:function(){
  if(state==='run'&&round&&!round.done)finish(true);
 },
 onStatus:function(s){
  drawOverlay(s);
  if(state==='setup'){
   var fill=s.calibrated?Math.min(1,s.jawDelta/(0.22/detector.sensitivity)):s.calibrationProgress;
   $('#mfill').style.width=(fill*100)+'%';
   $('#mfill').classList.toggle('hot',s.cvState==='approaching'||s.cvState==='bite');
   var ms=!s.faces.length?'face not in view':!s.calibrated?'calibrating resting face… ('+Math.round(s.calibrationProgress*100)+'%)':s.depthBlocked?'hand too close to camera':s.isSmilingWide?'smiling (suppressed)':s.cvState==='bite'?'bite! close & pull back':s.holdProgress>0?'hold at lips…':s.cvState==='approaching'?(s.isPinching?'bring grape to inner ring':'pinch a grape'):s.cvState==='cooldown'?'counted':'ready — pinch & eat a grape';
   $('#mstate').textContent=ms;
  }
 }
});

$$('[data-g]').forEach(function(b){b.addEventListener('click',function(){
 gKind=b.dataset.g;applyLook();lsSet('twelve.grape',gKind);$$('[data-g]').forEach(function(x){x.setAttribute('aria-checked',x===b)});queueSync()})});
$('#sens').addEventListener('input',function(){detector.setSensitivity(this.value/100)});
$('#showm').addEventListener('change',function(){showMask=this.checked;$('#ov').classList.toggle('on',showMask);if(!showMask)octx.clearRect(0,0,ov.width,ov.height)});
$('#recal').addEventListener('click',function(){detector.resetCalibration();toast('re-calibrating — keep a relaxed face')});
$('#ov').classList.add('on');

