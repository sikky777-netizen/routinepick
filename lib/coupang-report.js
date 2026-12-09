'use strict';
const {createHmac}=require('node:crypto');
const PATH='/v2/providers/affiliate_open_api/apis/openapi/v1/reports/commission',PAGE_SIZE=1000,MAX_PAGES=3;
const METRICS=['click','order','cancel','gmv','commission'];
const day=(now,offset)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now.getTime()+offset*86400000)).replaceAll('-','');
function period(days,now=new Date()){if(![1,7,30].includes(days))throw Error('invalid period');return {startDate:day(now,-days),endDate:day(now,-1),days}}
function queryFor(p,page,subId){if(!Number.isInteger(page)||page<0||page>=MAX_PAGES)throw Error('page');return new URLSearchParams({startDate:p.startDate,endDate:p.endDate,...(subId?{subId}:{}),page:String(page)}).toString()}
function sign(access,secret,query,now=new Date()){const date=now.toISOString().slice(2,19).replace(/[-:]/g,'')+'Z';const signature=createHmac('sha256',secret).update(date+'GET'+PATH+query).digest('hex');return 'CEA algorithm=HmacSHA256, access-key='+access+', signed-date='+date+', signature='+signature}
const blank=()=>Object.fromEntries(METRICS.map(k=>[k,0]));
function aggregate(rows,p,subId=''){
 if(!Array.isArray(rows))throw Error('invalid data');
 const daily=new Map(),seen=new Set(),totals=blank();
 for(const r of rows){
  if(!r||typeof r.date!=='string'||!/^\d{8}$/.test(r.date)||r.date<p.startDate||r.date>p.endDate||typeof r.trackingCode!=='string'||!r.trackingCode||typeof r.subId!=='string'||(subId&&r.subId!==subId))throw Error('invalid report row or scope');
  const key=JSON.stringify([r.date,r.trackingCode,r.subId]);if(seen.has(key))throw Error('duplicate report row');seen.add(key);
  const d=daily.get(r.date)||blank();
  for(const k of METRICS){const n=r[k];if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER||(['click','order','cancel'].includes(k)&&(!Number.isSafeInteger(n)||n<0)))throw Error('missing or invalid metric '+k);d[k]+=n;totals[k]+=n;if(!Number.isFinite(totals[k])||Math.abs(totals[k])>Number.MAX_SAFE_INTEGER)throw Error('overflow')}
  daily.set(r.date,d);
 }
 return {totals,series:[...daily].sort(([a],[b])=>a.localeCompare(b)).map(([date,data])=>({date,...data})),rowCount:rows.length,conversionRate:totals.click?totals.order/totals.click*100:null,earningsPerClick:totals.click?totals.commission/totals.click:null}
}
async function collect(p,subId,fetchPage){let rows=[];for(let page=0;page<MAX_PAGES;page++){const d=await fetchPage(queryFor(p,page,subId));if(String(d?.rCode)!=='0'||!Array.isArray(d.data)||d.data.length>PAGE_SIZE)throw Error('invalid upstream report');rows.push(...d.data);if(d.data.length<PAGE_SIZE)return {...aggregate(rows,p,subId),pages:page+1};}throw Error('report page limit; shorter period required')}
module.exports={PATH,PAGE_SIZE,MAX_PAGES,period,queryFor,sign,aggregate,collect};
