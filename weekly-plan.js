(function(root){
'use strict';
function weeklyPlan(groups,date=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
 const day=Math.floor(Date.UTC(p.year,p.month-1,p.day)/86400000),monday=day-((day+3)%7+7)%7,week=Math.floor((monday-4)/7);
 const label=d=>{const x=new Date(d*86400000);return x.getUTCFullYear()+'. '+(x.getUTCMonth()+1)+'. '+x.getUTCDate()};
 return {week,monday,date:label(monday),end:label(monday+6),picks:groups.map((g,i)=>g.keys[((week+i)%g.keys.length+g.keys.length)%g.keys.length])};
}
const api={weeklyPlan};if(typeof module==='object'&&module.exports)module.exports=api;else root.RoutineWeekly=api;
})(typeof globalThis==='object'?globalThis:this);
