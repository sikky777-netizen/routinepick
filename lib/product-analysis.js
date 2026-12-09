'use strict';
function paperQuantity(n){
  if(/각티슈|미용티슈|물티슈|키친타[올월]|점보롤|[×xX]\s*\d/.test(n))return null;
  const nums=re=>[...n.matchAll(re)].map(m=>Number(m[1]));
  const lengths=nums(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![a-zA-Z가-힣])/gi);
  const rolls=nums(/(\d+)\s*롤(?![가-힣])/g);
  const inner=nums(/(\d+)\s*개입(?![가-힣])/g);
  const outer=nums(/(\d+)\s*(?:개(?!입|[가-힣])|팩(?![가-힣])|박스(?![가-힣]))/g);
  if(lengths.length!==1||rolls.length>1||inner.length>1||outer.length>1||(rolls.length&&inner.length)||outer.some(x=>x!==1))return null;
  const count=rolls[0]??((/롤\s*화장지|두루마리/.test(n)&&outer[0]===1)?inner[0]:undefined);
  if(!Number.isSafeInteger(count)||count<=0||lengths[0]<=0)return null;
  return count*lengths[0];
}
function analyzeProduct(name,price,keyword=''){
 const n=String(name).normalize('NFKC').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').replace(/,/g,' ').trim(), p=Number(price);
 const review=(reason,category=null)=>({status:'review',category,reason,unit:null,quantity:null,unitPrice:null});
 if(!Number.isFinite(p)||p<=0)return review('가격 확인 필요');
 const cat=/배변패드|배변 패드/.test(n)?'pet':/기저귀/.test(n)?'baby':/화장지|두루마리/.test(n)?'paper':/주방세제|주방 세제/.test(n)?'kitchen':/샴푸/.test(n)?'beauty':/세탁세제|세탁 세제/.test(n)?'laundry':null;
 if(!cat)return review('상품군 확인 필요');
 if(n.includes('+') || /선택|랜덤|혼합|증정|사은품|세트|택\s*1/.test(n))return review('혼합 구성 또는 옵션 확인 필요',cat);
 if(cat==='laundry')return review('권장 1회 사용량 필요',cat);
 const get=(regex)=>[...n.matchAll(regex)].map(m=>Number(m[1]));
 const exactly=a=>a.length===1&&Number.isFinite(a[0])&&a[0]>0;
 let qty,unit;
 const packs=get(/(\d+)\s*(?:개입|팩|박스)(?![가-힣])/g);
 if(cat!=='paper'&&(packs.length>1 || /\d+\s*개(?!입|[가-힣])|[×xX]\s*\d/.test(n)))return review('포장 수량 중복 확인 필요',cat);
 const multiplier=packs[0]||1;
 if(cat==='pet'||cat==='baby'){
   const a=get(/(\d+)\s*(?:매|장)(?![가-힣])/g);
   if(!exactly(a))return review('총 장수 확인 필요',cat);
   qty=a[0]*multiplier;unit='장';
 }else if(cat==='paper'){
   qty=paperQuantity(n);if(qty===null)return review('롤 수·롤당 길이 또는 포장 수량 확인 필요',cat);unit='m';
 }else{
   const matches=[...n.matchAll(/(\d+(?:\.\d+)?)\s*(ml|mL|ML|L|l|리터|밀리리터)(?![a-zA-Z가-힣])/g)];
   if(matches.length!==1)return review('총 용량 확인 필요',cat);
   const m=matches[0];qty=Number(m[1])*(/^(l|리터)$/i.test(m[2])?1000:1)*multiplier/100;unit='100ml';
 }
 if(!Number.isFinite(qty)||qty<=0||qty>1000000)return review('수량 확인 필요',cat);
 return {status:'candidate',category:cat,reason:'상품명 기준 추정 · 옵션 및 동일 규격 확인 필요',unit,quantity:qty,unitPrice:Math.round(p/qty*100)/100};
}
module.exports = {analyzeProduct};
