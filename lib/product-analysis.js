'use strict';
const rules=[["paper","m","화장지|두루마리"],["wipes","장","물티슈"],["kitchen","100ml","주방\\s*세제|설거지\\s*세제"],["pet","장","배변\\s*패드"],["litter","kg","고양이\\s*모래|벤토나이트|두부\\s*모래"],["beauty","100ml","샴푸"],["laundry","100ml","세탁\\s*세제|액체\\s*세제"],["trash","장","쓰레기\\s*봉투|비닐\\s*봉투"],["gloves","켤레","고무\\s*장갑"],["dehumid","개","제습제|습기\\s*제거제"],["lint","장","먼지\\s*제거|돌돌이|테이프\\s*클리너"],["sponge","개","수세미"],["wrap","m","주방\\s*랩|비닐\\s*랩|위생\\s*랩"],["filter","개","거름망"],["toothpaste","100g","치약"],["soap","100ml","핸드\\s*워시|손\\s*세정제"],["tissue","장","미용\\s*티슈|각\\s*티슈"],["petbags","장","배변\\s*봉투|산책\\s*봉투"],["baby","장","기저귀"],["drywipes","장","건\\s*티슈|마른\\s*티슈"],["bodywash","100ml","바디\\s*워시|바디\\s*클렌저"],["lotion","100ml","바디\\s*로션|보습\\s*로션"],["handcream","100ml","핸드\\s*크림"],["sunscreen","100ml","선\\s*크림|자외선\\s*차단제"]];
function analyzeProduct(name,price,keyword=''){
 const n=String(name||'').normalize('NFKC').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').replace(/,/g,' ').trim(),p=Number(price);
 const matches=rules.filter(r=>new RegExp(r[2],'i').test(n)), expected=rules.filter(r=>new RegExp(r[2],'i').test(keyword));
 const r=matches.length===1?matches[0]:null, cat=r?.[0]||null;
 const review=reason=>({status:'review',category:cat,reason,unit:null,quantity:null,unitPrice:null});
 if(!Number.isFinite(p)||p<=0)return review('가격 확인 필요');
 if(!r||expected.length===1&&expected[0][0]!==cat)return review('상품군 확인 필요');
 if(/\+|선택|랜덤|혼합|증정|사은품|세트|택\s*1|[×xX]\s*\d|리필\s*본품|본품\s*리필/.test(n))return review('혼합 구성 또는 옵션 확인 필요');
 if(cat==='trash'&&/종량제/.test(n))return review('종량제 봉투 제외');
 if(cat==='lint'&&!/리필/.test(n))return review('리필 제품 확인 필요');
 if(cat==='laundry'&&/캡슐|분말|가루|시트/.test(n))return review('액체형 용량 비교 대상 아님');
 const nums=re=>[...n.matchAll(re)].map(m=>Number(m[1]));
 const outer=nums(/(\d+)\s*(?:팩|박스|통|병|개(?!입))(?![가-힣])/g), inner=nums(/(\d+)\s*개입(?![가-힣])/g);
 const length=nums(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![a-zA-Z가-힣])/gi);
 let qty=null,unit=r[1];
 if(cat==='paper'){
   if(/각티슈|미용티슈|물티슈|키친타[올월]|점보롤/.test(n))return review('일반 두루마리 확인 필요');
   const rolls=nums(/(\d+)\s*롤(?![가-힣])/g);
   if(length.length!==1||rolls.length>1||inner.length>1||outer.length>1||(rolls.length&&inner.length)||outer.some(x=>x!==1))return review('롤 수·길이·포장 수량 확인 필요');
   const count=rolls[0]??((/롤\s*화장지|두루마리/.test(n)&&outer[0]===1)?inner[0]:undefined);
   if(count>0)qty=count*length[0];
 }else if(unit==='100ml'||unit==='100g'||unit==='kg'){
   const volumes=[...n.matchAll(/(\d+(?:\.\d+)?)\s*(ml|밀리리터|l|리터|kg|킬로그램|g|그램)(?![a-zA-Z가-힣])/gi)];
   if(volumes.length!==1||outer.length>1||inner.length>1||(inner.length&&outer.some(x=>x!==1)))return review('용량 또는 포장 수량 확인 필요');
   const m=volumes[0],u=m[2].toLowerCase(),v=Number(m[1]),count=inner[0]??outer[0]??1;
   if(unit==='100ml'&&/^(ml|밀리리터|l|리터)$/.test(u))qty=v*(/^(l|리터)$/.test(u)?1000:1)*count/100;
   if(unit==='100g'&&/^(g|그램|kg|킬로그램)$/.test(u))qty=v*(/^(kg|킬로그램)$/.test(u)?1000:1)*count/100;
   if(unit==='kg'&&/^(g|그램|kg|킬로그램)$/.test(u))qty=v*(/^(g|그램)$/.test(u)?0.001:1)*count;
 }else if(unit==='m'){
   const rolls=nums(/(\d+)\s*롤(?![가-힣])/g);
   if(length.length===1&&rolls.length<=1&&outer.length<=1&&inner.length===0&&(!rolls.length||!outer.length||outer[0]===1))qty=length[0]*(rolls[0]??outer[0]??1);
 }else if(unit==='장'||unit==='켤레'){
   const count=nums(unit==='장'?/(\d+)\s*(?:매|장)(?![가-힣])/g:/(\d+)\s*켤레(?![가-힣])/g);
   if(count.length===1&&inner.length===0&&outer.length<=1){
      const pack=nums(/(\d+)\s*(?:팩|박스)(?![가-힣])/g);
      if(!outer.length||outer[0]===1||pack.length===1)qty=count[0]*(outer[0]??1);
   }else if(unit==='장'&&count.length===0&&inner.length===1&&outer.length<=1&&outer.every(x=>x===1)&&['trash','petbags','filter'].includes(cat))qty=inner[0];
 }else if(unit==='개'){
   if(inner.length===1&&outer.length<=1&&outer.every(x=>x===1))qty=inner[0];
   else if(!inner.length&&outer.length===1&&/\d+\s*개(?!입|[가-힣])/.test(n))qty=outer[0];
 }
 if(!Number.isFinite(qty)||qty<=0||qty>1000000)return review('총 사용량 또는 단위 확인 필요');
 if(['장','개','켤레'].includes(unit)&&!Number.isSafeInteger(qty))return review('수량 확인 필요');
 return {status:'candidate',category:cat,reason:'상품명 기준 추정 · 동일 규격 및 옵션 확인 필요',unit,quantity:qty,unitPrice:Math.round(p/qty*100)/100};
}
function recommendProducts(items){
 const unique=new Map();for(const x of items){const a=x.analysis;if(a?.status==='candidate'&&x.id&&Number.isFinite(x.price)&&x.price>0&&a.quantity>0&&!unique.has(x.id))unique.set(x.id,x)}
 const groups=new Map();for(const x of unique.values()){const a=x.analysis,k=a.category+'|'+a.unit;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
 const output=[];for(const candidates of groups.values()){const selected=new Map();const choose=(arr,label)=>{const x=arr[0];if(!x)return; if(!selected.has(x.id))selected.set(x.id,{...x,roles:[]});selected.get(x.id).roles.push(label)};
 choose([...candidates].sort((a,b)=>a.price/a.analysis.quantity-b.price/b.analysis.quantity||a.price-b.price),'가성비 후보');
 choose([...candidates].sort((a,b)=>a.price-b.price||a.price/a.analysis.quantity-b.price/b.analysis.quantity),'실속 후보');
 choose([...candidates].sort((a,b)=>b.analysis.quantity-a.analysis.quantity||a.price/a.analysis.quantity-b.price/b.analysis.quantity),'대용량 후보');
 output.push(...selected.values())}return output;
}
module.exports={analyzeProduct,recommendProducts};
