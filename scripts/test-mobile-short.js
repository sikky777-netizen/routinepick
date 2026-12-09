'use strict';
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 try{
  for(const [name,profile] of [['Android',devices['Galaxy S9+']],['iPhone viewport (Chromium)',devices['iPhone 13']]]){
   const context=await browser.newContext({...profile,locale:'ko-KR',timezoneId:'Asia/Seoul'});
   await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname==='ads-partners.coupang.com'&&u.pathname==='/g.js')return route.fulfill({contentType:'application/javascript',body:'window.PartnersCoupang={G:function(){}};'});if(u.hostname==='127.0.0.1'||u.protocol==='blob:')return route.continue();return route.abort()});
   const page=await context.newPage(),errors=[];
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
   await page.locator('#today-short button').click();
   const heading=await page.locator('#compare').innerText();
   if(!heading.includes('주방세제')&&fs.readFileSync('generated/latest-short.json','utf8').includes('"key": "kitchen"'))throw Error('wrong comparison category');
   if(errors.length)throw Error(name+' page errors '+errors.join('; '));
   console.log(JSON.stringify({profile:name,...before,playback:'pass',calculator:'pass'}));
   await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
