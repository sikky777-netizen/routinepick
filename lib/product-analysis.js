'use strict';
const rules=[["paper","m","화장지|두루마리"],["wipes","장","물티슈"],["kitchen","100ml","주방\\s*세제|설거지\\s*세제"],["pet","장","배변\\s*패드"],["litter","kg","고양이\\s*모래|벤토나이트|두부\\s*모래"],["beauty","100ml","샴푸"],["laundry","100ml","세탁\\s*세제|액체\\s*세제"],["trash","장","쓰레기\\s*봉투|비닐\\s*봉투"],["gloves","켤레","고무\\s*장갑"],["dehumid","개","제습제|습기\\s*제거제"],["lint","장","먼지\\s*제거|돌돌이|테이프\\s*클리너"],["sponge","개","수세미"],["wrap","m","주방\\s*랩|비닐\\s*랩|위생\\s*랩"],["filter","개","거름망"],["toothpaste","100g","치약"],["soap","100ml","핸드\\s*워시|손\\s*세정제"],["tissue","장","미용\\s*티슈|각\\s*티슈"],["petbags","장","배변\\s*봉투|산책\\s*봉투"],["baby","장","기저귀"],["drywipes","장","건\\s*티슈|마른\\s*티슈"],["bodywash","100ml","바디\\s*워시|바디\\s*클렌저"],["lotion","100ml","바디\\s*로션|보습\\s*로션"],["handcream","100ml","핸드\\s*크림"],["sunscreen","100ml","선\\s*크림|자외선\\s*차단제"]];
function unitForRoll(unit,cat){return unit==='m'||unit==='장'&&['petbags','lint','trash'].includes(cat)}
function analyzeProduct(name,price,keyword=''){
 const raw=String(name||'').normalize('NFKC').trim(), p=typeof price==='number'||typeof price==='string'&&/^\d+$/.test(price.trim())?Number(price):NaN;
 const malformedNumber=/\d\s*,\s*\d/.test(raw.replace(/\b\d{1,3}(?:,\d{3})+(?!\d|,\d)/g,m=>m.replace(/,/g,'')));
 const original=raw.replace(/\b\d{1,3}(?:,\d{3})+(?!\d|,\d)/g,m=>m.replace(/,/g,'')).replace(/,/g,' ').trim();
 const n=original.replace(/(\d+(?:\.\d+)?\s*(?:ml|밀리리터|l|리터|kg|킬로그램|g|그램|매|장|켤레|m|미터|롤))\s*[×xX*]\s*(\d+)\s*(개|팩|박스|통|병|롤)(?![가-힣])/gi,'$1 $2$3');
 const matches=rules.filter(r=>new RegExp(r[2],'i').test(n)), expected=rules.filter(r=>new RegExp(r[2],'i').test(keyword));
 const r=matches.length===1?matches[0]:null, cat=r?.[0]||null;
 const review=reason=>({status:'review',category:cat,reason,unit:null,quantity:null,unitPrice:null});
 if(!Number.isSafeInteger(p)||p<=0)return review('가격 확인 필요');
 if(malformedNumber)return review('숫자 구분 기호 확인 필요');
 if(!r||expected.length===1&&expected[0][0]!==cat)return review('상품군 확인 필요');
 if(/\+|선택|랜덤|혼합|증정|사은품|세트|택\s*1|[×xX*]\s*\d|리필\s*본품|본품\s*리필/.test(n))return review('혼합 구성 또는 옵션 확인 필요');
 if(/(?:이상|이하|부터|최대|최소|(?:^|\s)약\s*\d|\d\s*~\s*\d|\d\s*[-–]\s*\d)/.test(n))return review('수량 범위 또는 조건 확인 필요');
 if(/(?:\d+\.\d+\s*(?:개|팩|박스|통|병|롤|매|장|켤레)|(?:^|\s)-\s*\d|총\s*\d|각\s*\d|\d+\s*종|옵션|골라|택일|1\s*대\s*1)/.test(n))return review('총량·포장 수량 또는 옵션이 불명확합니다.');
 if(cat==='trash'&&/종량제/.test(n))return review('종량제 봉투 제외');
 if(cat==='lint'&&!/리필/.test(n))return review('리필 제품 확인 필요');
 if(cat==='laundry'&&/캡슐|분말|가루|시트/.test(n))return review('액체형 용량 비교 대상 아님');
 const nums=re=>[...n.matchAll(re)].map(m=>Number(m[1]));
 const outer=nums(/(\d+)\s*(?:팩|박스|통|병|개(?!입))(?![가-힣])/g), inner=nums(/(\d+)\s*개입(?![가-힣])/g);
 const length=nums(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![a-zA-Z가-힣])/gi);
 const rolls=nums(/(\d+)\s*롤(?![가-힣])/g), sheets=nums(/(\d+)\s*(?:매|장|켤레)(?![가-힣])/g);
 const weightVolume=nums(/(\d+(?:\.\d+)?)\s*(?:ml|밀리리터|l|리터|kg|킬로그램|g|그램)(?![a-zA-Z가-힣])/gi);
 if([...outer,...inner,...rolls,...sheets,...length,...weightVolume].some(x=>!Number.isFinite(x)||x<=0))return review('0 또는 잘못된 규격·수량');
 if(/\d+(?:\.\d+)?\s*(?:봉지|봉|포|묶음|상자|캔|다스|벌|쌍|개씩)(?![가-힣])/.test(n))return review('지원하지 않는 포장 단위 확인 필요');
 if(outer.length&&inner.length&&(/\d+\s*(?:개|병|통)(?!입|[가-힣])/.test(n)||outer.length!==1||outer[0]!==1))return review('중첩 포장 수량 확인 필요');
 if(rolls.length&&unitForRoll(r[1],cat)===false)return review('롤 수량과 사용 단위 불일치');
 if(length.length&&r[1]!=='m')return review('길이와 사용 단위 불일치');
 if(sheets.length&&!['장','켤레'].includes(r[1]))return review('매수와 사용 단위 불일치');
 if(weightVolume.length&&!['100ml','100g','kg'].includes(r[1]))return review('중량·용량과 사용 단위 불일치');
 if(r[1]==='장'&&/\d+\s*켤레(?![가-힣])/.test(n)||r[1]==='켤레'&&/\d+\s*(?:매|장)(?![가-힣])/.test(n))return review('매수·켤레 단위 불일치');
 let qty=null,unit=r[1];
 if(cat==='paper'){
   if(/각티슈|미용티슈|물티슈|키친타[올월]|점보롤/.test(n))return review('일반 두루마리 확인 필요');
   const rolls=nums(/(\d+)\s*롤(?![가-힣])/g);
   if(length.length!==1||rolls.length>1||inner.length>1||outer.length>1||(rolls.length&&inner.length)||outer.some(x=>x!==1))return review('롤 수·길이·포장 수량 확인 필요');
   const count=rolls[0]??((/롤\s*화장지|두루마리/.test(n)&&outer[0]===1)?inner[0]:undefined);
   if(count>0)qty=count*length[0];
 }else if(unit==='100ml'||unit==='100g'||unit==='kg'){
   const volumes=[...n.matchAll(/(\d+(?:\.\d+)?)\s*(ml|밀리리터|l|리터|kg|킬로그램|g|그램)(?![a-zA-Z가-힣])/gi)];
   if(volumes.length!==1||(!outer.length&&!inner.length)||outer.length>1||inner.length>1||(inner.length&&outer.some(x=>x!==1)))return review('용량 또는 포장 수량 확인 필요');
   const m=volumes[0],u=m[2].toLowerCase(),v=Number(m[1]),count=inner[0]??outer[0]??1;
   if(unit==='100ml'&&/^(ml|밀리리터|l|리터)$/.test(u))qty=v*(/^(l|리터)$/.test(u)?1000:1)*count/100;
   if(unit==='100g'&&/^(g|그램|kg|킬로그램)$/.test(u))qty=v*(/^(kg|킬로그램)$/.test(u)?1000:1)*count/100;
   if(unit==='kg'&&/^(g|그램|kg|킬로그램)$/.test(u))qty=v*(/^(g|그램)$/.test(u)?0.001:1)*count;
 }else if(unit==='m'){
   const rolls=nums(/(\d+)\s*롤(?![가-힣])/g);
   if(length.length===1&&rolls.length<=1&&outer.length<=1&&inner.length===0&&(!rolls.length||!outer.length||outer[0]===1))qty=length[0]*(rolls[0]??outer[0]??1);
 }else if(unit==='장'||unit==='켤레'){
   const count=nums(unit==='장'?/(\d+)\s*(?:매|장)(?![가-힣])/g:/(\d+)\s*켤레(?![가-힣])/g);
   if(unit==='장'&&rolls.length){
      if(rolls.length!==1||count.length!==1||inner.length||outer.length)return review('롤별 매수 또는 포장 수량 확인 필요');
      qty=count[0]*rolls[0];
   }else if(count.length===1&&inner.length===0&&outer.length<=1){
      const pack=nums(/(\d+)\s*(?:팩|박스)(?![가-힣])/g);
      if(!outer.length||outer[0]===1||pack.length===1)qty=count[0]*(outer[0]??1);
   }else if(unit==='장'&&count.length===0&&inner.length===1&&outer.length<=1&&outer.every(x=>x===1)&&['trash','petbags','filter'].includes(cat))qty=inner[0];
 }else if(unit==='개'){
   if(inner.length===1&&outer.length<=1&&outer.every(x=>x===1))qty=inner[0];
   else if(!inner.length&&outer.length===1&&/\d+\s*개(?!입|[가-힣])/.test(n))qty=outer[0];
 }
 if(!Number.isFinite(qty)||qty<=0||qty>1000000)return review('총 사용량 또는 단위 확인 필요');
 if(['장','개','켤레'].includes(unit)&&!Number.isSafeInteger(qty))return review('수량 확인 필요');
 return {status:'candidate',category:cat,reason:'상품명 기준 추정 · 동일 규격 및 옵션 확인 필요',unit,quantity:qty,unitPrice:Math.round(p/qty*100)/100,comparisonVerified:false};
}
// Compare only identical explicit product-name cores and identical per-pack specs.
function comparisonKey(x){
 const a=x?.analysis;
 if(a?.status!=='candidate'||!x.id||!Number.isSafeInteger(x.price)||x.price<=0||!Number.isFinite(a.quantity)||a.quantity<=0)return null;
 // Conservative suffix grammar: product name, single-pack measure, explicit pack count.
 // Keep every descriptor (brand, fragrance, size, concentration, refill etc.) in the core.
 const n=String(x.name||'').normalize('NFKC').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').replace(/,/g,' ').replace(/\s+/g,' ').trim();
 const m=n.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(ml|밀리리터|l|리터|kg|킬로그램|g|그램|매|장|켤레|m|미터|롤)\s*(?:[×xX*]\s*)?(\d+)\s*(개|팩|박스|통|병|롤)(?:입)?$/i);
 if(!m)return null;
 const core=m[1].trim().toLowerCase(),measure=Number(m[2]),pack=Number(m[4]),unit=m[3].toLowerCase(),container=m[5];
 // Generic names alone do not establish the same product. Keep exact words, no fuzzy matching.
 if(core.length<7||!/[가-힣a-z]/.test(core)||!Number.isSafeInteger(pack)||pack<1||measure<=0)return null;
 const generic=/^(?:주방\s*세제|설거지\s*세제|세탁\s*세제|액체\s*세제|화장지|두루마리\s*화장지|물티슈|고양이\s*모래|배변\s*패드|샴푸|치약|바디\s*로션|핸드\s*크림|바디\s*워시|선\s*크림|핸드\s*워시|수세미|기저귀)$/;
 const strippedCore=core.replace(/(?:^|\s)(?:프리미엄|대용량|고급|실속|가성비|초특가|할인|국산|업소용|가정용|일반|기본|인기|추천|고농축|농축|친환경|무향|순한|저자극)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
 if(generic.test(core)||generic.test(strippedCore)||/기획|특가|행사|리뉴얼|신형|구형|랜덤|혼합|옵션|선택/.test(core))return null;
 // Only compare the exact same physical measure and container. Avoid all cross-spec assumptions.
 let normalized=measure,canonical=unit;
 if(/^(l|리터)$/.test(unit)){normalized*=1000;canonical='ml'}else if(unit==='밀리리터'){canonical='ml'}else if(/^(kg|킬로그램)$/.test(unit)){normalized*=1000;canonical='g'}else if(unit==='그램'){canonical='g'}else if(unit==='미터'){canonical='m'}else if(unit==='매'){canonical='장'}
 const expectedQty=normalized*pack/(a.unit==='100ml'||a.unit==='100g'?100:a.unit==='kg'?1000:1);
 if(!Number.isFinite(expectedQty)||Math.abs(expectedQty-a.quantity)>1e-8*Math.max(1,expectedQty))return null;
 const checked=analyzeProduct(x.name,x.price);
 if(checked.status!=='candidate'||checked.category!==a.category||checked.unit!==a.unit||checked.quantity!==a.quantity)return null;
 return JSON.stringify([a.category,a.unit,core,normalized,canonical,container]);
}
function recommendProducts(items){
 const groups=new Map(),seen=new Set();
 for(const x of items){const key=comparisonKey(x);if(!key||seen.has(x.id))continue;seen.add(x.id);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x)}
 // A group of one is not a price comparison. Pick one group per category, by comparable count.
 const byCategory=new Map();
 for(const [key,rows] of groups){if(rows.length<2)continue;const category=rows[0].analysis.category,old=byCategory.get(category);if(!old||rows.length>old.rows.length||(rows.length===old.rows.length&&key<old.key))byCategory.set(category,{key,rows})}
 const result=[];
 for(const {key,rows} of byCategory.values()){
  const idCompare=(a,b)=>String(a.id).localeCompare(String(b.id));
  const unit=(a,b)=>a.price/a.analysis.quantity-b.price/b.analysis.quantity||a.price-b.price||idCompare(a,b);
  const total=(a,b)=>a.price-b.price||unit(a,b);
  const bulk=(a,b)=>b.analysis.quantity-a.analysis.quantity||unit(a,b);
  const selected=new Map();
  for(const [role,sort] of [['가성비 후보',unit],['실속 후보',total],['대용량 후보',bulk]]){const x=[...rows].sort(sort)[0];if(!selected.has(x.id))selected.set(x.id,{...x,roles:[],comparisonBasis:'상품명·개별 규격 일치 추정 / 상세 옵션 검수 전',groupSize:rows.length});selected.get(x.id).roles.push(role)}
  result.push(...selected.values());
 }
 return result;
}
function filterProducts(items){
 const reasons=Object.create(null),accepted=[],seen=new Set(),first=new Map(),conflicts=new Set();
 const fingerprint=x=>JSON.stringify([x?.name,x?.price,x?.url,x?.analysis?.category,x?.analysis?.unit,x?.analysis?.quantity]);
 for(const x of items){if(!x?.id)continue;const id=String(x.id),f=fingerprint(x);if(first.has(id)&&first.get(id)!==f)conflicts.add(id);else first.set(id,f)}
 const reject=reason=>{reasons[reason]=(reasons[reason]||0)+1};
 for(const x of items){
  const a=x?.analysis;
  if(!x?.id||!x.name||!Number.isSafeInteger(x.price)||x.price<=0||!x.url){reject('상품 식별·가격·링크 확인 불가');continue}
  if(a?.status!=='candidate'||!Number.isFinite(a.quantity)||a.quantity<=0||!Number.isFinite(a.unitPrice)||a.unitPrice<=0){reject(a?.reason||'수량·단가 확인 불가');continue}
  const id=String(x.id);if(conflicts.has(id)){reject('동일 상품 ID의 가격·규격 정보 불일치');continue}
  if(seen.has(id)){reject('중복 상품');continue}seen.add(id);accepted.push(x);
 }
 return {accepted,excluded:items.length-accepted.length,reasons:Object.entries(reasons).map(([reason,count])=>({reason,count}))};
}
module.exports={analyzeProduct,recommendProducts,filterProducts,comparisonKey};
