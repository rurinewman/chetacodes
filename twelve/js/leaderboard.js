/* Leaderboard fetch, render & score submission */
function renderLbInto(listEl,rows){
 if(!listEl)return;
 listEl.innerHTML='';
 if(!rows||!rows.length){
  var li=document.createElement('li');li.className='lb-empty';li.textContent='no scores yet — be the first to eat all twelve!';
  listEl.appendChild(li);return;
 }
 var myKey=session?session.displayName.toLowerCase():'';
 rows.forEach(function(r){
  var li=document.createElement('li');
  li.className='lb-row'+((myKey&&r.display_name&&r.display_name.toLowerCase()===myKey)?' me':'');
  var rk=document.createElement('span');rk.className='lb-rk'+(r.rank<=3?' r'+r.rank:'');rk.textContent=r.rank;
  var gp=document.createElement('img');gp.className='lb-gp';
  var gsrc=(r.grape==='red'?IMG.red.src:r.grape==='purple'?IMG.purple.src:IMG.green.src);
  gp.src=gsrc;gp.alt=r.grape||'green';
  var nm=document.createElement('span');nm.className='lb-nm';nm.textContent=r.display_name;
  if(r.mode==='tap'){var sm=document.createElement('small');sm.textContent='tap';nm.appendChild(sm)}
  var sc=document.createElement('span');sc.className='lb-sc';
  var b=document.createElement('b');b.textContent=r.on_time+'/12';
  var sub=document.createElement('span');
  sub.textContent=(r.finish_seconds!=null)?Number(r.finish_seconds).toFixed(1)+'s':(r.grapes_eaten<12?r.grapes_eaten+' eaten':'60s');
  sc.appendChild(b);sc.appendChild(sub);
  li.appendChild(rk);li.appendChild(gp);li.appendChild(nm);li.appendChild(sc);
  listEl.appendChild(li);
 });
}
function loadLeaderboard(){
 var pl=$('#lbPopList'),rl=$('#lbResList');
 return sbRpc('twelve_get_leaderboard',{p_limit:25}).then(function(rows){
  renderLbInto(pl,rows);renderLbInto(rl,rows);
 }).catch(function(){
  if(pl&&!pl.children.length)pl.innerHTML='<li class="lb-empty">could not load leaderboard right now.</li>';
  if(rl&&!rl.children.length)rl.innerHTML='<li class="lb-empty">could not load leaderboard right now.</li>';
 });
}
function submitScoreForRound(sw,eatenCount,finishSec,yr){
 var note=$('#lbResNote');
 if(!session){
  if(note)note.textContent='save a clock with your name + 4-grape combo to post your best score.';
  return loadLeaderboard();
 }
 if(note)note.textContent='saving score…';
 return sbRpc('twelve_submit_score',{
  p_name:session.name,p_combo:session.combo,p_on_time:sw,p_grapes_eaten:eatenCount,p_finish_seconds:finishSec,p_mode:mode==='tap'?'tap':'camera',p_year:yr
 }).then(function(res){
  if(note)note.textContent=(res&&res.ok)?(res.new_best?'new personal best saved to the leaderboard!':'your best score is on the leaderboard.'):'could not save score.';
  return loadLeaderboard();
 }).catch(function(){
  if(note)note.textContent='could not save score (offline).';
  return loadLeaderboard();
 });
}
