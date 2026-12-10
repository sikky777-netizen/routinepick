'use strict';
const assert=require('node:assert/strict');const {analyzeProduct,recommendProducts,filterProducts,comparisonKey}=require('../lib/product-analysis');
const fixtures=[["paper","두루마리 화장지 30m 30롤",900],["wipes","물티슈 80매 10팩",800],["kitchen","주방세제 500ml × 3개",15],["pet","배변패드 50매 2팩",100],["litter","고양이 모래 6kg 2개",12],["beauty","샴푸 500ml X 2병",10],["laundry","액체 세탁세제 2L 2개",40],["trash","쓰레기봉투 50매 2팩",100],["gloves","고무장갑 3켤레",3],["dehumid","제습제 10개",10],["lint","돌돌이 리필 60매 3팩",180],["sponge","수세미 5개입",5],["wrap","주방 랩 50m 2개",100],["filter","배수구 거름망 100개입",100],["toothpaste","치약 100g × 3개",3],["soap","핸드워시 250ml 2개",5],["tissue","각티슈 200매 3박스",600],["petbags","배변봉투 120매",120],["baby","기저귀 30매 2팩",60],["drywipes","건티슈 100매 2팩",200],["bodywash","바디워시 500ml 2개",10],["lotion","바디로션 300ml 2개",6],["handcream","핸드크림 50ml 2개",1],["sunscreen","선크림 50ml 2개",1],["kitchen","주방세제 1L + 500ml",null],["kitchen","주방세제 500ml 수세미 증정",null],["kitchen","주방세제 500ml × 3",null],["kitchen","주방세제 500ml 3개입 2팩",null],["kitchen","주방세제 500ml 1개 랜덤",null],["kitchen","주방세제 500ml~1000ml",null],["laundry","캡슐 세탁세제 30개",null],["paper","화장지 30m 30롤 2팩",null],["paper","화장지 30롤",null],["trash","종량제 쓰레기봉투 10장",null],["lint","돌돌이 60매",null],["handcream","핸드크림 50g 2개",null],["litter","고양이 모래 6000g 2개",12],["kitchen","주방세제 1,500ml 2개",30],["kitchen","주방세제 1.5L 2개",30],["kitchen","주방세제 0ml 3개",null],["wipes","물티슈 80매 10팩 2박스",null],["paper","화장지 30m 30롤 3겹",900],["kitchen","주방세제 500ml * 2통",10]];
fixtures.push(["kitchen","주방세제 500ml",null],["kitchen","주방세제 500ml 1.5개",null],["kitchen","주방세제 총 500ml 3개",null],["kitchen","주방세제 500ml 옵션 3개",null],["toothpaste","치약 약 100g 3개",null],["wipes","물티슈 80매 10개",null]);
let passed=0;for(const [key,name,qty] of fixtures){const x=analyzeProduct(name,9900);if(qty===null)assert.equal(x.status,'review',name);else{assert.equal(x.status,'candidate',name);assert.equal(x.category,key,name);assert.equal(x.quantity,qty,name);assert.equal(x.unitPrice,Math.round(9900/qty*100)/100,name);assert.equal(x.comparisonVerified,false,name)}passed++}
for(const [key,name,qty] of fixtures.filter(x=>x[2]!==null)){for(const price of [0,-1,NaN,Infinity])assert.equal(analyzeProduct(name,price).status,'review',name+' bad price')}
const a=analyzeProduct('주방세제 500ml × 3개',9900);const rows=recommendProducts([{id:'1',name:'A',price:9900,analysis:a},{id:'1',name:'A',price:9900,analysis:a},{id:'2',name:'B',price:10000,analysis:{status:'review'}}]);assert.equal(rows.length,0);console.log(JSON.stringify({fixtures:passed,categories:new Set(fixtures.map(x=>x[0])).size,invalidPriceCases:fixtures.filter(x=>x[2]!==null).length*4,ranking:'same-name candidates only',source:'synthetic fixtures, not real Coupang results'}));

const accepted={id:'ok',name:'주방세제 500ml 3개',price:9900,url:'https://www.coupang.com/test',analysis:a};
const invalid={id:'bad',name:'주방세제 500ml 옵션',price:9900,url:'https://www.coupang.com/test',analysis:analyzeProduct('주방세제 500ml 옵션',9900)};
const filtered=filterProducts([accepted,invalid,accepted,{...accepted,id:'no-url',url:null},{...accepted,id:'bad-price',price:9.5}]);
assert.deepEqual(filtered.accepted,[accepted]);assert.equal(filtered.excluded,4);assert.equal(filtered.reasons.reduce((n,r)=>n+r.count,0),4);
const empty=filterProducts([invalid]);assert.equal(empty.accepted.length,0);assert.equal(empty.excluded,1);assert.equal(recommendProducts(empty.accepted).length,0);
console.log(JSON.stringify({filter:'pass',excluded:4,empty:'pass',storage:'none',publicRanking:'disabled'}));

const mk=(id,name,price)=>({id,name,price,url:'https://www.coupang.com/test',analysis:analyzeProduct(name,price)});
const same=[mk('a','루틴 예시 주방세제 500ml 1개',4000),mk('b','루틴 예시 주방세제 500ml 3개',9000),mk('c','루틴 예시 주방세제 500ml 5개',16000)];
const others=[mk('d','루틴 예시 농축 주방세제 500ml 5개',1000),mk('e','루틴 예시 주방세제 1000ml 2개',1000),mk('f','루틴 예시 주방세제 500ml 3개 증정',500),mk('g','다른 브랜드 주방세제 500ml 5개',800)];
const picks=recommendProducts([...same,...others,same[0]]);
assert.equal(picks.length,3);assert.deepEqual(picks.map(x=>x.id),['b','a','c']);assert.deepEqual(picks.map(x=>x.roles[0]),['가성비 후보','실속 후보','대용량 후보']);assert.ok(picks.every(x=>x.analysis.comparisonVerified===false&&x.groupSize===3));
assert.equal(recommendProducts([same[0]]).length,0);assert.equal(recommendProducts(others).length,0);
assert.equal(comparisonKey(mk('h','주방세제 500ml 3개',9900)),null);
const combined=recommendProducts([mk('i','루틴 예시 주방세제 500ml 1개',4000),mk('j','루틴 예시 주방세제 500ml 3개',6000)]);
assert.equal(combined.length,2);assert.equal(combined[0].roles.length,2);
console.log(JSON.stringify({ranking:'pass',maxPerCategory:3,ambiguousExcluded:true,sameNameAndPack:true,distinctRoles:true,detailVerification:'pending'}));


// Regression tests for conflicting unit tokens, roll multipacks and unverifiable identities.
const accuracyCases=[
 ['kitchen','루틴 주방세제 500ml 2개 3롤',null],
 ['kitchen','루틴 주방세제 500ml 1개 3개입',null],
 ['kitchen','루틴 주방세제 500ml 1,2개',null],
 ['kitchen','루틴 주방세제 500ml 2개 3매',null],
 ['kitchen','루틴 주방세제 500ml 2개 3m',null],
 ['kitchen','루틴 주방세제 500ml 2개 3봉',null],
 ['kitchen','루틴 주방세제 500ml 2개 0매',null],
 ['kitchen','루틴 주방세제 500ml 2개입 1팩',10],
 ['kitchen','루틴 주방세제 500ml, 2개',10],
 ['kitchen','루틴 주방세제 1,500ml 2개',30],
 ['kitchen','루틴 주방세제 1.5L 2개',30],
 ['wipes','루틴 물티슈 80매 10롤',null],
 ['petbags','루틴 배변봉투 15매 8롤',120],
 ['petbags','루틴 배변봉투 15매 × 8롤',120],
 ['petbags','루틴 배변봉투 15매 8롤 2팩',null],
 ['lint','루틴 돌돌이 리필 60매 3롤',180],
 ['trash','루틴 쓰레기봉투 20매 4롤',80],
 ['gloves','루틴 고무장갑 3켤레 2매',null],
 ['paper','루틴 두루마리 화장지 30m 30롤 2장',null],
 ['sponge','루틴 수세미 5개 2롤',null],
 ['beauty','루틴 샴푸 500ml 2개 50g',null],
 ['wrap','루틴 주방 랩 50m 2개 3매',null]
];
for(const [key,name,qty] of accuracyCases){const p=analyzeProduct(name,9900);assert.equal(p.status,qty===null?'review':'candidate',name);assert.equal(p.quantity,qty,name);if(qty!==null){assert.equal(p.category,key,name);assert.equal(p.unitPrice,Math.round(9900/qty*100)/100,name)}}
for(const p of [true,false,null,{},[],['9900'],'9e3','9,900',''])assert.equal(analyzeProduct('주방세제 500ml 2개',p).status,'review');
const rollRows=[mk('r1','루틴 예시 배변봉투 15매 8롤',12000),mk('r2','루틴 예시 배변봉투 15장 × 4롤',7200)];
assert.equal(rollRows[0].analysis.quantity,120);
assert.equal(rollRows[0].analysis.unitPrice,100);
assert.equal(rollRows[1].analysis.quantity,60);
assert.equal(comparisonKey(rollRows[0]),comparisonKey(rollRows[1]));
assert.equal(recommendProducts(rollRows).length,2);
assert.equal(comparisonKey(mk('generic','프리미엄 대용량 주방세제 500ml 2개',9900)),null);
assert.equal(comparisonKey({...same[0],analysis:{...same[0].analysis,quantity:50}}),null);
const conflicting=filterProducts([same[0],{...same[0],price:500},same[1]]);
assert.deepEqual(conflicting.accepted,[same[1]]);
assert.equal(conflicting.excluded,2);
assert.equal(conflicting.reasons[0].reason,'동일 상품 ID의 가격·규격 정보 불일치');
assert.equal(filterProducts([same[0],same[0]]).accepted.length,1);
console.log(JSON.stringify({accuracyRegressions:accuracyCases.length,invalidPriceTypes:9,rollMultipack:'pass',genericIdentity:'excluded',inconsistentQuantity:'excluded',conflictingDuplicate:'excluded',source:'synthetic'}));
