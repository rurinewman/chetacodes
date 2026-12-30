/* Midnight countdown target & optional server clock sync */
/* ---------- midnight ---------- */
function nextMid(){var n=new Date(),y=n.getFullYear()+1;return new Date(y,0,1,0,0,0,0)}
function fmtCd(ms){if(ms<0)ms=0;var s=Math.floor(ms/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;
 function p(n){return(n<10?'0':'')+n}return(d?d+'d ':'')+p(h)+':'+p(m)+':'+p(x)}
function updCd(){var t=fmtCd(nextMid()-Date.now());$('#cd').textContent=t;$('#cd2').textContent=t;$('#cd3').textContent=t}
setInterval(updCd,1000);updCd();

