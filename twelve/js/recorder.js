/* Canvas-composited video recorder with clock overlay & audio */
/* ---------- video recorder (camera + clock overlay) ---------- */
var recState={recorder:null,chunks:[],url:null,blob:null,ext:'webm',mime:'video/webm',raf:0,active:false,plateImg:null,grapeImg:null};
var recCv=document.createElement('canvas');recCv.width=720;recCv.height=960;
var recCtx=recCv.getContext('2d');
function clearRecUrl(){
 if(recState.url){try{URL.revokeObjectURL(recState.url)}catch(e){}recState.url=null}
 recState.blob=null;
 var rv=$('#recVid');if(rv){rv.pause();rv.removeAttribute('src');rv.load()}
 $('#recWrap').hidden=true;
 $('#resultUI').classList.remove('has-rec');
}
function pickRecMime(){
 if(typeof MediaRecorder==='undefined')return null;
 var cands=[
  {mime:'video/mp4;codecs=avc1.42E01E,mp4a.40.2',ext:'mp4'},
  {mime:'video/mp4',ext:'mp4'},
  {mime:'video/webm;codecs=vp9,opus',ext:'webm'},
  {mime:'video/webm;codecs=vp8,opus',ext:'webm'},
  {mime:'video/webm;codecs=vp9',ext:'webm'},
  {mime:'video/webm',ext:'webm'}
 ];
 for(var i=0;i<cands.length;i++){
  if(!MediaRecorder.isTypeSupported||MediaRecorder.isTypeSupported(cands[i].mime))return cands[i];
 }
 return {mime:'',ext:'webm'};
}
function cacheClockArt(){
 var svg=document.createElementNS(NS,'svg');
 svg.setAttribute('xmlns',NS);svg.setAttribute('viewBox','0 0 400 400');svg.setAttribute('width','400');svg.setAttribute('height','400');
 var defs=$('#face defs').cloneNode(true);svg.appendChild(defs);
 var pa=$('#plateArt').cloneNode(true);
 // Hide fine details to match the corner clock look
 pa.querySelectorAll('.detail').forEach(function(d){d.remove()});
 svg.appendChild(pa);
 var xml=new XMLSerializer().serializeToString(svg);
 var pImg=new Image();
 pImg.onload=function(){recState.plateImg=pImg};
 pImg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
 var l=look(),gImg=new Image();
 gImg.onload=function(){recState.grapeImg=gImg};
 gImg.src=l.o.src;
}
function drawRecFrame(){
 if(!recState.active)return;
 var W=recCv.width,H=recCv.height;
 recCtx.fillStyle='#0a0b10';recCtx.fillRect(0,0,W,H);
 if(vid.videoWidth&&vid.videoHeight){
  var vw=vid.videoWidth,vh=vid.videoHeight,sc=Math.max(W/vw,H/vh),dw=vw*sc,dh=vh*sc,dx=(W-dw)/2,dy=(H-dh)/2;
  recCtx.save();recCtx.translate(W,0);recCtx.scale(-1,1);
  recCtx.drawImage(vid,dx,dy,dw,dh);
  recCtx.restore();
 }
 // Draw corner clock (236x236 in top-right of 720x960 frame)
 var cs=236,cx=W-cs-24,cy=24,ccx=cx+cs/2,ccy=cy+cs/2,ks=cs/400;
 recCtx.save();
 recCtx.shadowColor='rgba(0,0,0,0.45)';recCtx.shadowBlur=18;recCtx.shadowOffsetY=6;
 if(recState.plateImg){recCtx.drawImage(recState.plateImg,cx,cy,cs,cs)}
 recCtx.restore();
 // Draw grapes (or gold pip if eaten)
 var P=PL[plate],l=look(),gw=34*P.gs*ks,gh=gw*l.o.h/l.o.w,eatenN=round?round.eaten.length:0;
 for(var i=0;i<12;i++){
  var d=(i+1)*30,pp=pol(RG,d),gx=cx+pp[0]*ks,gy=cy+pp[1]*ks;
  if(i<eatenN){
   recCtx.save();
   recCtx.beginPath();recCtx.arc(gx,gy,4.5*ks,0,Math.PI*2);
   recCtx.fillStyle=round.eaten[i].sweet?'#B08A3E':'#C9B98F';recCtx.fill();
   recCtx.restore();
  }else if(recState.grapeImg){
   var jit=(((i*37)%9)-4)*1.6,gsc=P.gs*(.95+((i*13)%5)*.025)/P.gs,fx=(i%2?-1:1);
   recCtx.save();recCtx.translate(gx,gy);recCtx.rotate((d+jit)*Math.PI/180);recCtx.scale(gsc*fx,gsc);
   recCtx.drawImage(recState.grapeImg,-gw/2,-gh*0.62,gw,gh);
   recCtx.restore();
  }
 }
 // Draw live brass clock hand
 var el_=round?(performance.now()-round.t0)/1000:0;
 var deg=el_>0?Math.min(360,el_*6):0;
 var hl=P.hl*ks;
 recCtx.save();recCtx.translate(ccx,ccy);recCtx.rotate(deg*Math.PI/180);
 recCtx.shadowColor='rgba(42,29,8,0.42)';recCtx.shadowBlur=5;recCtx.shadowOffsetX=2;recCtx.shadowOffsetY=3;
 recCtx.beginPath();recCtx.moveTo(0,16*ks);recCtx.lineTo(-3*ks,4*ks);recCtx.lineTo(0,-hl);recCtx.lineTo(3*ks,4*ks);recCtx.closePath();
 recCtx.fillStyle='#DFBF78';recCtx.fill();recCtx.lineWidth=1;recCtx.strokeStyle='rgba(107,79,28,0.6)';recCtx.stroke();
 recCtx.beginPath();recCtx.arc(0,0,9*ks,0,Math.PI*2);recCtx.fillStyle='#B08A3E';recCtx.fill();recCtx.stroke();
 recCtx.restore();
 // Subtle count pill bottom-left
 var cnt=round?round.eaten.length:0;
 var tLeft=round?Math.max(0,el_>0?60-el_:60):60;
 recCtx.save();
 recCtx.font='500 26px "DM Sans",system-ui,sans-serif';
 recCtx.fillStyle='rgba(20,20,24,0.52)';
 var pill=cnt+' / 12  ·  '+tLeft.toFixed(1)+'s';
 var pw=recCtx.measureText(pill).width+34;
 recCtx.beginPath();
 if(recCtx.roundRect)recCtx.roundRect(24,H-74,pw,48,24);else recCtx.rect(24,H-74,pw,48);
 recCtx.fill();
 recCtx.fillStyle='#fff';recCtx.textBaseline='middle';recCtx.fillText(pill,41,H-50);
 recCtx.restore();
 recState.raf=requestAnimationFrame(drawRecFrame);
}
function startRecording(){
 clearRecUrl();
 if(!camOn||!vid.videoWidth||typeof MediaRecorder==='undefined'||!recCv.captureStream)return;
 var pick=pickRecMime();if(!pick)return;
 cacheClockArt();
 recState.chunks=[];recState.ext=pick.ext;recState.mime=pick.mime||'video/webm';recState.active=true;
 recState.raf=requestAnimationFrame(drawRecFrame);
 try{
  var cStream=recCv.captureStream(30);
  var audioCtx=ensureAC();
  if(audioCtx&&sfxDest){
   if(micSrc){try{micSrc.disconnect()}catch(e){}micSrc=null}
   if(stream&&stream.getAudioTracks&&stream.getAudioTracks().length){
    try{
     micSrc=audioCtx.createMediaStreamSource(new MediaStream([stream.getAudioTracks()[0]]));
     micSrc.connect(sfxDest);
    }catch(e){}
   }
   var aTracks=sfxDest.stream.getAudioTracks();
   if(aTracks.length){cStream.addTrack(aTracks[0])}
  }
  var opts=pick.mime?{mimeType:pick.mime,videoBitsPerSecond:2800000,audioBitsPerSecond:128000}:{videoBitsPerSecond:2800000,audioBitsPerSecond:128000};
  var mr=new MediaRecorder(cStream,opts);
  mr.ondataavailable=function(e){if(e.data&&e.data.size>0)recState.chunks.push(e.data)};
  mr.onstop=function(){
   cancelAnimationFrame(recState.raf);recState.active=false;
   if(micSrc){try{micSrc.disconnect()}catch(e){}micSrc=null}
   if(recState.chunks.length){
    var b=new Blob(recState.chunks,{type:recState.mime});
    recState.blob=b;
    recState.url=URL.createObjectURL(b);
    var rv=$('#recVid');rv.src=recState.url;
    if(state==='result'){
     $('#recWrap').hidden=false;$('#resultUI').classList.add('has-rec');
     rv.play().catch(function(){});
    }
    var canSh=false;
    try{var f=new File([b],'twelve-grapes.'+recState.ext,{type:recState.mime});canSh=!!(navigator.canShare&&navigator.canShare({files:[f]}))}catch(e){}
    $('#shareRec').hidden=!canSh;
   }
  };
  recState.recorder=mr;
  mr.start(250);
 }catch(e){recState.active=false;cancelAnimationFrame(recState.raf)}
}
function stopRecording(discard){
 recState.active=false;cancelAnimationFrame(recState.raf);
 if(micSrc){try{micSrc.disconnect()}catch(e){}micSrc=null}
 if(recState.recorder&&recState.recorder.state!=='inactive'){
  if(discard){recState.chunks=[];recState.recorder.onstop=null}
  try{recState.recorder.stop()}catch(e){}
 }
 recState.recorder=null;
}
$('#dlRec').addEventListener('click',function(){
 if(!recState.url)return;
 var a=document.createElement('a');
 a.href=recState.url;a.download='twelve-grapes-'+(round?round.year:nextMid().getFullYear())+'.'+recState.ext;
 document.body.appendChild(a);a.click();document.body.removeChild(a);
});
$('#shareRec').addEventListener('click',function(){
 if(!recState.blob||!navigator.share)return;
 var f=new File([recState.blob],'twelve-grapes-'+(round?round.year:nextMid().getFullYear())+'.'+recState.ext,{type:recState.mime});
 navigator.share({files:[f],title:'Twelve Grapes · chetacodes'}).catch(function(){});
});

