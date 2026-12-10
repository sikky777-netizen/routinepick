'use strict';
const {validateEvents,initial,applyBatch,report}=require('../lib/analytics-core');
const crypto=require('node:crypto');
const {choose}=require('../scripts/daily-short');
const ledger=require('../generated/shorts-history.json');
const PATH='routinepick-analytics/rolling-v1.json';
const token=()=>process.env.ROUTINEPICK_ANALYTICS_BLOB_TOKEN||'';
const enabled=()=>process.env.ROUTINEPICK_ANALYTICS_ENABLED==='1'&&!!token();
const auth=req=>{const expected=process.env.ROUTINEPICK_ADMIN_TOKEN||'',provided=String(req.headers['x-routinepick-admin-token']||'');return !!expected&&!!provided&&crypto.timingSafeEqual(crypto.createHash('sha256').update(expected).digest(),crypto.createHash('sha256').update(provided).digest())};
async function read(blob){
 let g;try{g=await blob.get(PATH,{access:'private',token:token(),useCache:false,abortSignal:AbortSignal.timeout(4000)})}catch(e){if(e instanceof blob.BlobNotFoundError)return null;throw e}
 if(!g)return null;
 if(g.statusCode!==200||!g.stream||!g.blob?.etag||g.blob.size>1024*1024)throw Error('analytics read failed');
 const state=JSON.parse(await new Response(g.stream).text());if(state?.version!==1||!state.days||typeof state.days!=='object')throw Error('analytics state');
 return {state,etag:g.blob.etag};
}
async function write(blob,state,current){
 try{await blob.put(PATH,JSON.stringify(state),{access:'private',token:token(),addRandomSuffix:false,allowOverwrite:!!current,...(current?{ifMatch:current.etag}:{}),contentType:'application/json',abortSignal:AbortSignal.timeout(4000)});return true}catch(e){
  if(e instanceof blob.BlobPreconditionFailedError)return false;
  if(!current){const existing=await read(blob);if(existing)return false}
  throw e;
 }
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({ok:true,enabled:enabled(),mode:'anonymous-aggregate',retentionDays:30});
 if(req.method!=='POST')return res.status(405).json({error:'POST only'});
 let body=req.body;try{if(typeof body==='string'){if(body.length>8000)throw Error();body=JSON.parse(body)}if(!body||JSON.stringify(body).length>8000)throw Error()}catch{return res.status(400).json({error:'invalid request'})}
 if(body.action==='report'){
  if(!auth(req))return res.status(401).json({error:'관리자 인증 필요'});
  if(!enabled())return res.status(200).json({enabled:false,report:null,message:'집계 저장소 및 활성화 설정 대기'});
  try{const blob=await import('@vercel/blob'),current=await read(blob);const now=new Date(),stats=report(current?.state||initial(),body.days===30?30:7,now);let planningDraft=null;try{const d=choose(now,ledger,{mode:'seasonal-only',scores:{},interestReport:stats});const next=d.skip?choose(new Date(now.getTime()+86400000),ledger,{mode:'seasonal-only',scores:{},interestReport:stats}):d;if(!next.skip)planningDraft={date:next.date,key:next.key,title:next.title,planningMode:next.planningMode,previewOnly:true}}catch{}return res.status(200).json({enabled:true,report:stats,planningDraft,source:'first-party events',purchases:null,revenue:null})}catch{return res.status(503).json({error:'집계 저장소 조회 실패'})}
 }
 if(body.action!=='collect')return res.status(400).json({error:'invalid action'});
 if(!enabled())return res.status(200).json({accepted:false,reason:'disabled'});
 if(req.headers.origin!=='https://'+req.headers.host)return res.status(403).json({error:'same origin only'});
 let events;try{events=validateEvents(body.events)}catch{return res.status(400).json({error:'invalid events'})}
 try{const blob=await import('@vercel/blob');for(let attempt=0;attempt<3;attempt++){const current=await read(blob),next=applyBatch(current?.state||initial(),events);if(!next.accepted)return res.status(200).json({accepted:false,reason:'daily-cap'});if(await write(blob,next.state,current))return res.status(200).json({accepted:true})}return res.status(503).json({accepted:false,reason:'conflict'})}catch{return res.status(503).json({accepted:false,reason:'storage'})}
};