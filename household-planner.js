'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RoutineHousehold=factory()})(typeof window==='undefined'?globalThis:window,function(){
 const quantity=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1000000;
 const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000;
 const shared=new Set(['laundry','trash','kitchen','sponge','wrap','filter','gloves','dehumid','lint','soap']);
 const personal=new Set(['paper','tissue','toothpaste','beauty','bodywash','lotion','handcream','sunscreen','wipes','drywipes']);
 function exampleUsage(key,base,people){
  if(!quantity(base)||![1,2,3,4,5,6].includes(people))return null;
  // Heuristic examples only, never survey-derived. Baby and pet depend on actual use.
  const factor=shared.has(key)?1+(people-1)*0.45:personal.has(key)?people:1;
  return Math.round(base*factor*100)/100;
 }
 function ceilRatio(a,b){const r=a/b,n=Math.round(r);return Math.abs(r-n)<=1e-10*Math.max(1,r)?n:Math.ceil(r)}
 function build(categories,budget,maxStock=3){
  if(!Array.isArray(categories)||categories.length>24||!money(budget)||![1,2,3,6,12].includes(maxStock)||categories.some(x=>!x||typeof x.key!=='string')||new Set(categories.map(x=>x.key)).size!==categories.length)return {status:'invalid',rows:[]};
  const rows=[];
  for(const c of categories){
   if(!c||typeof c.key!=='string'||!quantity(c.usage)||!quantity(c.stock)||!Array.isArray(c.options)||c.options.length>3||!money(c.shipping)||!c.options.every(o=>o&&quantity(o.qty)&&o.qty>0&&money(o.price)&&o.price>0))return {status:'invalid',rows:[]};
   const shortage=Math.max(0,c.usage-c.stock),days=c.usage>0?c.stock/c.usage*30:null;
   const row={key:c.key,priority:c.priority===true,usage:c.usage,stock:c.stock,days,shortage,candidate:null,reference:null,status:shortage===0?'enough':'no-fit'};
   if(shortage>0){
    const options=c.options.filter(o=>o.qty<=c.usage*maxStock+1e-9).map((o,i)=>{const packs=Math.max(1,ceilRatio(shortage,o.qty));return {...o,packs,total:(o.price+c.shipping)*packs,leftover:Math.max(0,c.stock+packs*o.qty-c.usage)}}).filter(o=>Number.isSafeInteger(o.total)&&o.total>=0&&o.total<=1000000000);
    options.sort((a,b)=>a.total-b.total||a.leftover-b.leftover||a.qty-b.qty);
    if(options.length){row.candidate=options[0];row.reference=options[options.length-1];row.status='pending'}
   }
   rows.push(row);
  }
  const needed=rows.filter(r=>r.candidate).sort((a,b)=>Number(b.priority)-Number(a.priority)||a.days-b.days||a.key.localeCompare(b.key));
  let remaining=budget,planned=0,reference=0,deferred=0;
  for(const r of needed){if(r.candidate.total<=remaining){r.status='planned';remaining-=r.candidate.total;planned+=r.candidate.total;reference+=r.reference.total}else{r.status='deferred';deferred+=r.candidate.total}}
  const required=needed.reduce((n,r)=>n+r.candidate.total,0);
  return {status:'ready',rows,required,planned,remaining,deferred,budgetGap:Math.max(0,required-budget),unpriced:rows.filter(r=>r.status==='no-fit').length,exampleDifference:reference-planned};
 }
 return {exampleUsage,build};
});
