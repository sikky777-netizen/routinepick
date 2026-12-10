(function(root){
'use strict';
const DAY=86400000,epoch=Math.floor(Date.UTC(2020,0,6)/DAY);
const seasonal={봄:['gloves','lint','sunscreen','petbags'],여름:['dehumid','sunscreen','bodywash','litter','filter'],가을:['laundry','lint','lotion'],겨울:['laundry','gloves','handcream','lotion','paper','wipes']};
const seasonOf=m=>m>=3&&m<=5?'봄':m>=6&&m<=8?'여름':m>=9&&m<=11?'가을':'겨울';
const label=d=>{const x=new Date(d*DAY);return x.getUTCFullYear()+'. '+(x.getUTCMonth()+1)+'. '+x.getUTCDate()};
function calendar(date){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));const day=Math.floor(Date.UTC(p.year,p.month-1,p.day)/DAY);return {day,monday:day-((day+3)%7+7)%7,season:seasonOf(p.month)}}
let cache=null;
function weeklyPlan(groups,date=new Date()){
 const {monday}=calendar(date),week=Math.floor((monday-4)/7),season=seasonOf(new Date(monday*DAY).getUTCMonth()+1),signature=JSON.stringify(groups.map(g=>g.keys));
 if(cache?.monday===monday&&cache.signature===signature)return cache.value;
 // Start from a fixed epoch, never repeat the same category on consecutive weeks.
 // Age dominates after several weeks; a seasonal editorial bonus breaks near ties.
 const start=monday<epoch||monday>epoch+4200*7?monday:epoch;
 const picks=[],reasons={};
 for(const g of groups){
  const keys=g.keys,last=Object.fromEntries(keys.map((k,i)=>[k,-(i+1)]));let previous=null,choice=null,score=0,age=0;
  for(let d=start,w=0;d<=monday;d+=7,w++){
   const s=seasonOf(new Date(d*DAY).getUTCMonth()+1);
   const rows=keys.filter(k=>keys.length===1||k!==previous).map(k=>({key:k,age:w-last[k],score:(w-last[k])*3+(seasonal[s].includes(k)?5:0)})).sort((a,b)=>b.score-a.score||b.age-a.age||a.key.localeCompare(b.key));
   choice=rows[0]?.key;score=rows[0]?.score;age=rows[0]?.age;last[choice]=w;previous=choice;
  }
  picks.push(choice);reasons[choice]={score,age,seasonal:seasonal[season].includes(choice),text:seasonal[season].includes(choice)?season+'철 관리 가이드 · 추천 순환 반영':'생활용품 추천 순환 · 최근 미선정 품목 우선'};
 }
 const value={week,monday,date:label(monday),end:label(monday+6),season,picks,reasons,mode:'seasonal-rotation-v2'};
 cache={monday,signature,value};return value;
}
function dailyPlan(groups,date=new Date()){
 const t=calendar(date),w=weeklyPlan(groups,date);
 return {day:t.day,date:label(t.day),season:t.season,picks:w.picks.slice(),week:w.week,mode:w.mode,reasons:w.reasons};
}
// Interest is an optional, bounded editorial signal, not demand, visits or sales.
function interestPlan(groups,date=new Date(),report=null){
 const w=weeklyPlan(groups,date),weights={guide_click:2,compare_click:3,search_click:1,affiliate_click:4};
 const counts={},scores={},all=groups.flatMap(g=>g.keys);let total=0,valid=true;
 for(const k of all){const src=report?.categories?.[k]||{};let n=0,score=0;for(const [e,weight] of Object.entries(weights)){const v=src[e]??0;if(!Number.isSafeInteger(v)||v<0||v>1000000){valid=false;continue}n+=v;score+=v*weight}counts[k]=n;scores[k]=score;total+=n}
 const today=calendar(date).day,dayISO=d=>new Date(d*DAY).toISOString().slice(0,10);
 const series=Array.isArray(report?.series)?report.series:[],days=new Set(series.map(x=>x?.date).filter(d=>typeof d==='string'&&d>=dayISO(today-29)&&d<=dayISO(today)));
 const eligible=!!report&&valid&&[7,30].includes(report.days)&&[dayISO(today),dayISO(today-1)].includes(report.end)&&days.size>=3&&total>=30&&Array.isArray(report.cappedDays)&&report.cappedDays.length===0;
 const boosts={};for(const k of all)boosts[k]=eligible&&counts[k]>=5?Math.min(8,Math.round(8*scores[k]/Math.max(1,...Object.values(scores)))):0;
 const rows=w.picks.map((k,i)=>({key:k,group:groups[i].id,base:w.reasons[k].score,boost:boosts[k],actions:eligible?counts[k]:null,score:w.reasons[k].score+boosts[k],reason:w.reasons[k].text})).sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
 return {mode:eligible?'interest-assisted':'seasonal-only',rows,boosts,actions:eligible?total:null,notice:eligible?'집계된 관심 이벤트를 제한적으로 반영 · 실제 구매·판매량 아님':'관심 데이터 미연결·표본 부족·상한 도달 또는 오래된 집계 · 계절·추천 순환만 적용'};
}
const api={weeklyPlan,dailyPlan,interestPlan};if(typeof module==='object'&&module.exports)module.exports=api;else root.RoutineWeekly=api;
})(typeof globalThis==='object'?globalThis:this);
