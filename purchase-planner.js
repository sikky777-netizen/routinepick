'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RoutinePurchase=factory()})(typeof window==='undefined'?globalThis:window,function(){
 const validMoney=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=100000000;
 const validQty=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1000000;
 const parseShipping=v=>typeof v==='string'&&/^\d{1,9}$/.test(v.trim())&&validMoney(Number(v.trim()))?Number(v.trim()):null;
 const periodOptions=[1,3,6,12],stockOptions=[1,2,3,6,12];
 function plan(items,usage,months=3,maxStock=3){
  if(!Array.isArray(items)||items.length<2||items.length>3||!validQty(usage)||!periodOptions.includes(months)||!stockOptions.includes(maxStock)||items.some(x=>!x||!validQty(x.qty)||!validMoney(x.price)||x.price===0))return {status:'invalid',rows:[],winners:[],savings:null};
  const demand=usage*months;
  const rows=items.map((item,index)=>{
   const stockMonths=item.qty/usage,ratio=demand/item.qty;
   const nearest=Math.round(ratio),packs=Math.max(1,Math.abs(ratio-nearest)<=1e-10*Math.max(1,ratio)?nearest:Math.ceil(ratio));
   const leftover=Math.max(0,packs*item.qty-demand),overstock=stockMonths>maxStock+1e-10;
   const shipping=validMoney(item.shipping)?item.shipping:null;
   const total=shipping===null?null:(item.price+shipping)*packs;
   const usableTotal=Number.isSafeInteger(total)&&total>=0?total:null;
   return {index,packs,stockMonths,overstock,shipping,initial:shipping===null?null:item.price+shipping,unitCost:shipping===null?null:(item.price+shipping)/item.qty,leftover,total:usableTotal,monthly:usableTotal===null?null:usableTotal/months};
  });
  const eligible=rows.filter(r=>!r.overstock);
  if(!eligible.length)return {status:'overstock',rows,winners:[],savings:null};
  if(eligible.some(r=>r.total===null))return {status:'unknown',rows,winners:[],savings:null};
  const min=Math.min(...eligible.map(r=>r.total)),max=Math.max(...eligible.map(r=>r.total));
  return {status:eligible.length===1?'single':'ready',rows,winners:eligible.filter(r=>r.total===min).map(r=>r.index),savings:eligible.length>1?max-min:null};
 }
 return {plan,parseShipping};
});
