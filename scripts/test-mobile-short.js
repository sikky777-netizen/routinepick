'use strict';
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
async function verifyCalculator(page){
 return page.evaluate(()=>{
  const fail=m=>{throw Error(m)},q=id=>document.getElementById(id),number=v=>new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2}).format(v);
  const input=(id,value)=>{q(id).value=String(value);q(id).dispatchEvent(new Event('input',{bubbles:true}))};
  let tested=0;
  for(const [id,c] of Object.entries(catalog)){
   pick(id);
   const factor=['100ml','100g'].includes(c.unit)?100:1,unit=factor===100?c.unit.slice(3):c.unit;
   if(Number(q('usage').value)!==c.usage*factor||!q('usage-label').textContent.includes('('+unit+')'))fail(id+' default input');
   const raw=factor===100?100:1;input('usage',raw);
   const costs=c.data.map(([p,n])=>p/n),gap=(Math.max(...costs)-Math.min(...costs))*raw/factor;
   if(!q('insight').textContent.includes('월 '+number(raw)+' '+unit+' 사용')||!q('insight').textContent.includes('월 '+number(gap)+'원'))fail(id+' gap '+q('insight').textContent);
   const card=q('results').querySelector('.product.best'),best=c.data.find(([p,n])=>p/n===Math.min(...costs));
   const values=[...card.querySelectorAll('dd')].map(x=>x.textContent);
   if(values[1]!==number(best[1]*factor)+' '+unit||values[2]!==number(best[0]/best[1]*raw/factor)+'원')fail(id+' quantity or monthly cost '+values.join('/'));
   tested++;
  }
  pick('kitchen');input('usage',1000);if(!q('insight').textContent.includes('월 1,000 ml 사용')||!q('insight').textContent.includes('월 1,550원'))fail('1000ml regression');
  input('usage',100);for(const [i,n,p,a] of [[0,'테스트 A',4000,500],[1,'테스트 B',9000,1000]]){q('name'+i).value=n;q('price'+i).value=p;q('qty'+i).value=a}
  q('calculate').click();if(!q('insight').textContent.includes('월 100 ml 사용')||!q('insight').textContent.includes('월 100원'))fail('manual conversion '+q('insight').textContent);
  const best=q('results').querySelector('.product.best');if(!best.textContent.includes('800원')||![...best.querySelectorAll('dd')].some(x=>x.textContent==='500 ml'))fail('manual price');
  if(q('purchase-plan')){
  // Shipping and full-pack purchase planning must not infer unknown fees.
  input('usage',500);q('purchase-months').value='3';q('purchase-months').dispatchEvent(new Event('change'));
  if(!q('purchase-summary').textContent.includes('배송비를 모두 확인'))fail('unknown shipping');
  input('purchase-shipping-0',3000);input('purchase-shipping-1',0);
  if(q('purchase-results').querySelectorAll('.purchase-winner').length!==1||!q('purchase-results').querySelector('.purchase-winner').textContent.includes('테스트 B'))fail('shipping-aware ranking '+q('purchase-summary').textContent);
  input('usage',1000);if(q('purchase-shipping-0').value!=='3000')fail('shipping value lost on usage change');
  input('usage',500);q('purchase-stock').value='1';q('purchase-stock').dispatchEvent(new Event('change'));
  if(!q('purchase-summary').textContent.includes('하나뿐')||q('purchase-results').querySelectorAll('.purchase-winner').length)fail('stock cap');
  q('purchase-stock').value='3';q('purchase-stock').dispatchEvent(new Event('change'));
    input('usage',0);if(!q('insight').textContent.includes('올바르게 입력'))fail('invalid usage');
  if(!q('purchase-summary').textContent.includes('확인하세요'))fail('invalid purchase usage');
  pick('paper');if(q('purchase-shipping-0').value!=='')fail('shipping retained across category');
  }else{input('usage',0);if(!q('insight').textContent.includes('올바르게 입력'))fail('invalid usage')}
  return {categories:tested,manual:'pass',invalid:'pass',regression1000ml:'pass'};
 })
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 try{
  for(const [name,profile] of [['Android',devices['Galaxy S9+']],['iPhone viewport (Chromium)',devices['iPhone 13']]]){
   const context=await browser.newContext({...profile,locale:'ko-KR',timezoneId:'Asia/Seoul'});
   await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname==='ads-partners.coupang.com'&&u.pathname==='/g.js')return route.fulfill({contentType:'application/javascript',body:'window.PartnersCoupang={G:function(){}};'});if(u.hostname==='127.0.0.1'||u.protocol==='blob:')return route.continue();return route.abort()});
   const page=await context.newPage(),errors=[],analyticsEvents=[];
   await context.route('**/api/analytics',async route=>{if(route.request().method()==='GET')return route.fulfill({json:{enabled:true}});const b=route.request().postDataJSON();if(b.action==='collect'){analyticsEvents.push(...b.events);return route.fulfill({json:{accepted:true}})}if(b.action==='report'){if(route.request().headers()['x-routinepick-admin-token']!=='test-only')throw Error('analytics auth missing');return route.fulfill({json:{enabled:true,report:{start:'2026-12-04',end:'2026-12-10',totals:{page_view:10,short_play:5,compare_click:4,compare_success:3,affiliate_click:2},categories:{kitchen:{compare_click:4}},shorts:{'kitchen-v2':{short_play:5}},sources:{short:{affiliate_click:2}},series:[],cappedDays:[]}}})}throw Error('unexpected analytics action')});
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8080/#shorts',{waitUntil:'domcontentloaded'});
   const video=page.locator('#today-short video');
   await video.waitFor({state:'visible',timeout:20000});
   await page.waitForFunction(()=>{const v=document.querySelector('#today-short video');return v&&v.readyState>=2&&Number.isFinite(v.duration)},null,{timeout:15000});
   const before=await video.evaluate(v=>({duration:v.duration,width:v.videoWidth,height:v.videoHeight,controls:v.controls,inline:v.playsInline,paused:v.paused,rect:v.getBoundingClientRect().width,viewport:innerWidth}));
   if(Math.abs(before.duration-12)>.2||before.width!==720||before.height!==1280||!before.controls||!before.inline||!before.paused||before.rect>before.viewport)throw Error(name+' invalid player '+JSON.stringify(before));
   await video.evaluate(async v=>{await v.play()});
   await page.waitForFunction(()=>document.querySelector('#today-short video').currentTime>.5,null,{timeout:10000});
   await video.evaluate(v=>v.pause());
   await page.locator('#short-guide').click();
   const heading=await page.locator('#compare').innerText();
   if(!heading.includes('주방세제')&&fs.readFileSync('generated/latest-short.json','utf8').includes('"key": "kitchen"'))throw Error('wrong comparison category');
   const manifest=JSON.parse(fs.readFileSync('generated/latest-short.json','utf8')),shortKey=manifest.key;
   const shortInfo=await page.evaluate(k=>({name:catalog[k].name,unit:catalog[k].unit}),shortKey);
   if(!await page.locator('#today-short a').getAttribute('href').then(x=>new URL(x).searchParams.get('q')===shortInfo.name))throw Error('wrong short search destination');
   // Exercise both weekly eligibility branches without real affiliate calls.
   await page.evaluate(async k=>{window.originalWeekly=RoutineWeekly.weeklyPlan;RoutineWeekly.weeklyPlan=(...args)=>({...window.originalWeekly(...args),picks:[k]});await drawShorts()},shortKey);
   let shortCalls=0;await page.route('**/api/coupang-search',route=>{shortCalls++;const b=route.request().postDataJSON();if(b.public!==true||b.key!==shortKey)throw Error('wrong short category');return route.fulfill({json:{recommendations:[1,2].map(i=>({id:'short-'+i,name:'모의 영상 상품 '+i,price:4000*i,url:'https://www.coupang.com/test-'+i,analysis:{category:shortKey,unit:shortInfo.unit,quantity:i*5,status:'candidate'}})),checkedAt:new Date().toISOString()}})});
   await page.locator('#short-live').click();await page.waitForFunction(()=>document.querySelector('#mode').textContent==='쿠팡 실시간 조회 후보');if(shortCalls!==1||await page.locator('#results a[rel*="sponsored"]').count()!==2)throw Error('short commerce path');
   await page.evaluate(()=>{for(const a of document.querySelectorAll('#results a'))a.addEventListener('click',e=>e.preventDefault(),{once:true})});await page.locator('#results a[rel*="sponsored"]').first().click();await page.waitForFunction(()=>true);await page.waitForResponse(r=>r.url().includes('/api/analytics')&&r.request().method()==='POST',{timeout:3000}).catch(()=>{});await page.evaluate(()=>RoutineAnalytics.flush());
   await page.evaluate(async()=>{RoutineWeekly.weeklyPlan=(...args)=>({...window.originalWeekly(...args),picks:[]});await drawShorts()});
   if(await page.locator('#short-live').count())throw Error('out-of-week live CTA');
   await page.locator('#short-guide').click();if(shortCalls!==1)throw Error('out-of-week requested API');
   await page.evaluate(async()=>{RoutineWeekly.weeklyPlan=window.originalWeekly;delete window.originalWeekly;await drawShorts()});await page.unroute('**/api/coupang-search');
   console.log(JSON.stringify({profile:name,shortCommerce:'pass',outOfWeekFallback:'pass',affiliateLinks:'pass',mock:true}));
   const weeklyHome=await page.locator('#weekly-pickgrid h3').allTextContents();if(weeklyHome.length!==6)throw Error('weekly guide count');
   const liveKey=await page.evaluate(()=>RoutineWeekly.weeklyPlan(groups).picks[0]);const unit=await page.evaluate(k=>catalog[k].unit,liveKey);
   let publicCalls=0;await page.route('**/api/coupang-search',route=>{publicCalls++;const body=route.request().postDataJSON();if(body.public!==true||body.key!==liveKey)throw Error('public key');const recommendations=publicCalls===1?[1,2].map(i=>({id:'public-'+i,name:'모의 상품 '+i,price:4000*i,url:'https://www.coupang.com/test-'+i,analysis:{category:liveKey,unit,quantity:i*5,status:'candidate'}})):[];return route.fulfill({json:{recommendations,checkedAt:new Date().toISOString()}})});
   await page.locator('#weekly-pickgrid button').first().click();await page.waitForFunction(()=>document.querySelector('#mode').textContent==='쿠팡 실시간 조회 후보');if(await page.locator('#results .product').count()!==2)throw Error('public results missing');await page.locator('#usage').fill('100');if(publicCalls!==1)throw Error('calculator triggered API');if(await page.locator('#results a[rel*="sponsored"]').count()!==2)throw Error('affiliate links missing');
   await page.locator('#live-compare').click();await page.waitForFunction(()=>document.querySelector('#mode').textContent==='실제 상품 비교 대기');if(await page.locator('#results .product').count()!==0||publicCalls!==2)throw Error('empty live results not cleared');
   await page.unroute('**/api/coupang-search');console.log(JSON.stringify({profile:name,publicLive:'pass',noForcedRecommendation:'pass',extraCalls:0,mock:true}));
   await page.evaluate(()=>RoutineAnalytics.flush());if(!analyticsEvents.some(e=>e.event==='page_view')||!analyticsEvents.some(e=>e.event==='short_play')||!analyticsEvents.some(e=>e.event==='affiliate_click'&&e.source==='short')||analyticsEvents.some(e=>Object.keys(e).some(k=>!['event','key','source','shortId'].includes(k))))throw Error('analytics event instrumentation '+JSON.stringify(analyticsEvents));
   const homeCalc=await verifyCalculator(page);console.log(JSON.stringify({profile:name,page:'home',...homeCalc}));
   const household=await page.evaluate(()=>{
    const q=id=>document.getElementById(id),check=(ok,msg)=>{if(!ok)throw Error(msg)};
    check(document.querySelectorAll('[id^="hh-use-"]').length===24,'household categories');
    q('household-people').value='4';q('household-apply').click();check(q('hh-usage-paper').value==='1200','household usage');
    q('hh-stock-paper').value='1200';q('household-budget').value='0';q('household-calculate').click();
    check(q('household-results').textContent.includes('구매 불필요'),'household stock');
    check(q('household-results').textContent.includes('예산 부족'),'household budget');
    q('household-budget').value='50000';q('household-calculate').click();
    check(q('household-summary').textContent.includes('예산 내 구매비'),'household summary');
    const card=[...q('household-results').querySelectorAll('article')].find(e=>e.querySelector('h3').textContent==='화장지');
    card.querySelector('button').click();check(q('usage').value==='1200','household comparison handoff');
    return {household:'pass',categories:24};
   });console.log(JSON.stringify({profile:name,...household}));
   await page.goto('http://127.0.0.1:8080/?guide='+encodeURIComponent(shortKey)+'#compare',{waitUntil:'domcontentloaded'});if(!(await page.locator('#title').textContent()).includes(shortInfo.name))throw Error('SNS guide landing category');if(await page.locator('#mode').textContent()!=='가상 예시 데이터')throw Error('unexpected automatic search on SNS landing');
   await page.goto('http://127.0.0.1:8080/admin.html',{waitUntil:'domcontentloaded'});
   const weeklyAdmin=await page.locator('#plan-list button').evaluateAll(bs=>bs.map(b=>b.lastChild.textContent));if(JSON.stringify(weeklyHome)!==JSON.stringify(weeklyAdmin))throw Error('weekly plan mismatch '+JSON.stringify({weeklyHome,weeklyAdmin}));
   const rotation=await page.evaluate(()=>{const a=RoutineWeekly.weeklyPlan(groups,new Date('2026-12-06T14:59:59Z')),b=RoutineWeekly.weeklyPlan(groups,new Date('2026-12-06T15:00:00Z')),c=RoutineWeekly.weeklyPlan(groups,new Date('2026-12-13T14:59:59Z'));return a.week!==b.week&&b.week===c.week&&b.picks.every((k,i)=>k!==a.picks[i])&&JSON.stringify(b.picks)===JSON.stringify(c.picks)});
   if(!rotation)throw Error('KST week boundary');
   let calls=0;await page.route('**/api/coupang-search',async route=>{calls++;const d=route.request().postDataJSON();if(d.limit!==10)throw Error('wrong weekly limit');return route.fulfill({json:{received:10,accepted:0,excluded:10,recommendations:[],checkedAt:new Date().toISOString()}})});
   page.on('dialog',d=>d.accept());await page.locator('#token').fill('test-only');await page.locator('#weekly-run').click();await page.waitForFunction(()=>document.querySelector('#weekly-status').textContent.startsWith('완료'));if(calls!==6||await page.locator('#weekly-results section').count()!==6||await page.locator('#token').inputValue()!=='')throw Error('weekly batch failed');
   await page.locator('#weekly-clear').click();if(await page.locator('#weekly-results section').count())throw Error('clear failed');
   console.log(JSON.stringify({profile:name,weekly:'pass',apiCalls:calls,storage:'none',mock:true}));
   await page.unroute('**/api/coupang-search');
   const sample=[{id:'demo-a',name:'검증 예시 주방세제 500ml 1개',price:4000,url:'https://www.coupang.com/test-a',analysis:{category:'kitchen',unit:'100ml',quantity:5,status:'candidate',unitPrice:800},roles:['실속 후보'],groupSize:2},{id:'demo-b',name:'검증 예시 주방세제 500ml 2개',price:6000,url:'https://www.coupang.com/test-b',analysis:{category:'kitchen',unit:'100ml',quantity:10,status:'candidate',unitPrice:600},roles:['가성비 후보','대용량 후보'],groupSize:2}];
   await page.route('**/api/coupang-search',route=>route.fulfill({json:{received:2,accepted:2,excluded:0,exclusionReasons:[],items:sample,recommendations:sample,checkedAt:new Date().toISOString()}}));
   await page.locator('#token').fill('test-only');await page.locator('#admin-keyword').fill('주방세제');await page.locator('#admin button').click();
   const previewButton=page.locator('#recommend-results button');await previewButton.waitFor({state:'visible'});const [popup]=await Promise.all([page.waitForEvent('popup'),previewButton.click()]);
   await popup.waitForFunction(()=>document.querySelector('#mode')?.textContent==='관리자 검증용 상품',null,{timeout:15000});
   if(await popup.locator('#results .product').count()!==2)throw Error('preview rows');
   await popup.locator('#usage').fill('1000');const insight=await popup.locator('#insight').textContent();if(!insight.includes('월 2,000원')||!insight.includes('연간 24,000원'))throw Error('preview annual '+insight);
   await popup.locator('#usage-slider').evaluate(e=>{e.value='500';e.dispatchEvent(new Event('input',{bubbles:true}))});if(await popup.locator('#usage').inputValue()!=='500')throw Error('slider sync');
   await popup.reload({waitUntil:'domcontentloaded'});if((await popup.locator('#mode').textContent())!=='가상 예시 데이터')throw Error('preview persisted');
   await popup.close();console.log(JSON.stringify({profile:name,consumerPreview:'pass',annual:'pass',slider:'pass',persisted:false,mock:true}));
   await page.locator('#analytics-token').fill('test-only');await page.locator('#analytics-load').click();await page.waitForFunction(()=>document.querySelector('#analytics-totals').children.length===8);if(!await page.locator('#analytics-detail').textContent().then(x=>x.includes('상품군별 관심도')))throw Error('analytics dashboard missing');for(const [id,value] of [['report-clicks','100'],['report-orders','10'],['report-sales','500000'],['report-commission','15000']])await page.locator('#'+id).fill(value);if(!(await page.locator('#report-summary').textContent()).includes('주문/클릭 10%'))throw Error('official conversion calculator');console.log(JSON.stringify({profile:name,analytics:'pass',officialReportCalculator:'pass',mock:true}));
   await page.route('**/api/coupang-report',async route=>{const b=route.request().postDataJSON();if(route.request().headers()['x-routinepick-admin-token']!=='test-only'||b.days!==7)throw Error('report authorization or period');return route.fulfill({json:{period:{startDate:'20261203',endDate:'20261209',days:7},scope:'account-wide',totals:{click:100,order:10,cancel:2,gmv:500000,commission:15000},series:[{date:'20261209',click:100,order:10,cancel:2,gmv:500000,commission:15000}],rowCount:1,conversionRate:10,earningsPerClick:150,pages:1,checkedAt:new Date().toISOString()}})});
   await page.locator('#official-token').fill('test-only');await page.locator('#official-load').click();await page.waitForFunction(()=>document.querySelector('#official-totals').children.length===7);
   if(!(await page.locator('#official-status').textContent()).includes('루틴픽 전용 아님')||!(await page.locator('#official-totals').textContent()).includes('15,000원')||await page.locator('#official-token').inputValue()!=='')throw Error('official report dashboard');
   console.log(JSON.stringify({profile:name,officialReport:'pass',scopeLabel:'pass',mock:true}));
   const adminCalc=await verifyCalculator(page);console.log(JSON.stringify({profile:name,page:'admin',...adminCalc}));
   if(errors.length)throw Error(name+' page errors '+errors.join('; '));
   console.log(JSON.stringify({profile:name,...before,playback:'pass',calculator:'pass'}));
   await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
