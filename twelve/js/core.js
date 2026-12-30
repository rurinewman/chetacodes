/* Core DOM helpers, app root & score verdicts */
var $=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var NS='http://www.w3.org/2000/svg';
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}
var app=$('#app');
var VERD=[
[12,'All twelve, right on time. A very good year ahead.'],
[10,'Nearly flawless. A very good year ahead.'],
[7,'Mostly on time. A solid year ahead.'],
[4,'A bit of a scramble, but you got there.'],
[1,'Slow start. The year has plenty of room.'],
[0,'None on time. Plenty of year left, though.']];
function verdictFor(sw){for(var i=0;i<VERD.length;i++){if(sw>=VERD[i][0])return VERD[i][1]}return VERD[5][1]}

var gKind='green';
