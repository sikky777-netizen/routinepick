'use strict';
const {names}=require('./weekly-public');
const EVENTS=['page_view','short_play','guide_click','compare_click','compare_success','affiliate_click','search_click','compare_unavailable'];
const SOURCES=['home','weekly','short','sns','calculator'];
const MAX_BATCH=24,MAX_DAYS=30,DAILY_BATCH_LIMIT=50;
const safeKey=k=>typeof k==='string'&&Object.hasOwn(names,k);
function dayKey(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
function validateEvents(events){
 if(!Array.isArray(events)||events.length<1||events.length>MAX_BATCH)throw Error('invalid batch');
 const unique=new Map();
 for(const e of events){
  if(!e||Object.keys(e).some(k=>!['event','key','source','shortId'].includes(k))||!EVENTS.includes(e.event)||!SOURCES.includes(e.source)||!(e.key===''||safeKey(e.key)))throw Error('invalid event');
  if(e.event!=='page_view'&&!safeKey(e.key))throw Error('missing category');
  if(e.shortId!==''&&(!safeKey(e.key)||typeof e.shortId!=='string'||!new RegExp('^'+e.key+'-v[1-5]$').test(e.shortId)))throw Error('invalid short');
  if(e.event==='short_play'&&!e.shortId)throw Error('missing short');
  const clean={event:e.event,key:e.key,source:e.source,shortId:e.shortId};unique.set(JSON.stringify(clean),clean);
 }
 return [...unique.values()];
}
function emptyDay(){return {batches:0,totals:{},categories:{},shorts:{},sources:{}}}
function initial(){return {version:1,days:{}}}
function add(map,k){map[k]=(map[k]||0)+1}
function addEvent(bucket,e){add(bucket.totals,e.event);if(e.key){bucket.categories[e.key]??={};add(bucket.categories[e.key],e.event)}if(e.shortId){bucket.shorts[e.shortId]??={};add(bucket.shorts[e.shortId],e.event)}bucket.sources[e.source]??={};add(bucket.sources[e.source],e.event)}
function applyBatch(state,events,now=new Date()){
 if(state?.version!==1||!state.days||typeof state.days!=='object')throw Error('invalid state');
 const day=dayKey(now),min=dayKey(new Date(now.getTime()-(MAX_DAYS-1)*86400000));
 const days=Object.fromEntries(Object.entries(state.days).filter(([k])=>k>=min&&k<=day)),bucket=days[day]||emptyDay();
 if(bucket.batches>=DAILY_BATCH_LIMIT)return {accepted:false,state:{version:1,days}};
 bucket.batches++;for(const e of events)addEvent(bucket,e);days[day]=bucket;return {accepted:true,state:{version:1,days}};
}
function report(state,days,now=new Date()){
 const end=dayKey(now),start=dayKey(new Date(now.getTime()-(days-1)*86400000));
 const rows=Object.entries(state.days||{}).filter(([k])=>k>=start&&k<=end).sort(([a],[b])=>a.localeCompare(b)).map(([date,data])=>({date,...data}));
 const totals={},categories={},shorts={},sources={};
 const merge=(dest,src)=>{for(const [k,n] of Object.entries(src||{}))dest[k]=(dest[k]||0)+n};
 for(const r of rows){merge(totals,r.totals);for(const [dest,src] of [[categories,r.categories],[shorts,r.shorts],[sources,r.sources]])for(const [k,v] of Object.entries(src||{})){dest[k]??={};merge(dest[k],v)}}
 return {start,end,days,totals,categories,shorts,sources,series:rows.map(r=>({date:r.date,...r.totals})),cappedDays:rows.filter(r=>r.batches>=DAILY_BATCH_LIMIT).map(r=>r.date),dailyBatchLimit:DAILY_BATCH_LIMIT};
}
module.exports={validateEvents,initial,applyBatch,report,dayKey,EVENTS,DAILY_BATCH_LIMIT};