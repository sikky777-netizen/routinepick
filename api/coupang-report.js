'use strict';
const crypto=require('node:crypto');
const {period,collect,sign,PATH}=require('../lib/coupang-report');
const {reserveReport,LIMIT}=require('../lib/search-quota');
const auth=req=>{const expected=process.env.ROUTINEPICK_ADMIN_TOKEN||'',provided=String(req.headers['x-routinepick-admin-token']||'');return !!expected&&!!provided&&crypto.timingSafeEqual(crypto.createHash('sha256').update(expected).digest(),crypto.createHash('sha256').update(provided).digest())};
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({ok:true,beta:true,configured:false,enabled:false,automaticPublishing:false});
 return res.status(503).json({error:'개발용 베타: 실제 외부 API 연결 및 수익 기능은 비활성화되어 있습니다.',beta:true});
 if(req.method==='GET')return res.status(200).json({ok:true,version:'commission-report-v1',configured:!!(process.env.COUPANG_ACCESS_KEY&&process.env.COUPANG_SECRET_KEY&&process.env.BLOB_READ_WRITE_TOKEN),quotaLimit:LIMIT,quotaWindowMinutes:61});
 if(req.method!=='POST')return res.status(405).json({error:'POST 요청만 가능합니다.'});
 if(!auth(req))return res.status(401).json({error:'관리자 인증이 필요합니다.'});
 let body=req.body;try{if(typeof body==='string'){if(body.length>1000)throw Error();body=JSON.parse(body)}if(!body||Object.keys(body).some(k=>k!=='days')||![1,7,30].includes(body.days))throw Error()}catch{return res.status(400).json({error:'조회 기간을 선택하세요.'})}
 const access=process.env.COUPANG_ACCESS_KEY,secret=process.env.COUPANG_SECRET_KEY,subId=process.env.ROUTINEPICK_REPORT_SUB_ID||'';
 if(!access||!secret)return res.status(503).json({error:'쿠팡 API 키 설정 필요'});
 if(subId&&!/^[a-zA-Z0-9_-]{1,80}$/.test(subId))return res.status(503).json({error:'서브 ID 설정을 확인하세요.'});
 const p=period(body.days);let failure=null;
 try{
  const result=await collect(p,subId,async query=>{
   let quota;try{quota=await reserveReport()}catch{failure={status:503,message:'실적 API 호출 보호 저장소 확인 실패 · 요청 중단'};throw Error('quota')}
   if(!quota.allowed){failure={status:429,message:'실적 조회 자체 한도 도달 · 나중에 다시 조회하세요.',retryAfter:quota.retryAfter};throw Error('quota')}
   const r=await fetch('https://api-gateway.coupang.com'+PATH+'?'+query,{method:'GET',headers:{Authorization:sign(access,secret,query)},redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!r.ok){failure={status:502,message:'쿠팡 실적 API 응답 오류 (HTTP '+r.status+')'};throw Error('upstream')}
   const d=await r.json();if(String(d?.rCode)!=='0'){failure={status:502,message:'쿠팡 실적 API 승인 또는 응답 코드 확인 필요'};throw Error('upstream code')}
   return d;
  });
  return res.status(200).json({period:p,scope:subId?'configured-sub-id':'account-wide',...result,source:'coupang-commission-report',checkedAt:new Date().toISOString(),settlementConfirmed:false});
 }catch(e){if(failure?.retryAfter)res.setHeader('Retry-After',String(failure.retryAfter));return res.status(failure?.status||502).json({error:failure?.message||'실적 응답 형식 또는 페이지 수를 확인해야 합니다. 조회 기간을 줄이거나 쿠팡 공식 리포트를 확인하세요.',stage:'report-incomplete'})}
};