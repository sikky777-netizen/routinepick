'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {validateAsset,uploadBody,verifyChannel}=require('../lib/youtube-shorts');
const cfg=()=>({id:process.env.YOUTUBE_CLIENT_ID,secret:process.env.YOUTUBE_CLIENT_SECRET,refresh:process.env.YOUTUBE_REFRESH_TOKEN,channel:process.env.YOUTUBE_CHANNEL_ID,blob:process.env.ROUTINEPICK_ANALYTICS_BLOB_TOKEN});
const configured=c=>!!(c.id&&c.secret&&c.refresh&&/^UC[A-Za-z0-9_-]{22}$/.test(c.channel||'')&&c.blob);
function authorized(req){const expected=process.env.ROUTINEPICK_ADMIN_TOKEN||'',given=String(req.headers['x-routinepick-admin-token']||'');return !!expected&&!!given&&crypto.timingSafeEqual(crypto.createHash('sha256').update(expected).digest(),crypto.createHash('sha256').update(given).digest())}
async function access(c){const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:c.id,client_secret:c.secret,refresh_token:c.refresh,grant_type:'refresh_token'}),redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Google 인증 갱신 실패');const d=await r.json();if(typeof d.access_token!=='string'||!d.access_token)throw Error('인증 응답 오류');return d.access_token}
async function asset(){const dir=path.join(process.cwd(),'generated');return validateAsset(JSON.parse(await fs.readFile(path.join(dir,'latest-short.json'),'utf8')),await fs.readFile(path.join(dir,'latest-short.b64'),'utf8'))}
async function lock(c,m){
 const blob=await import('@vercel/blob');
 const key='routinepick-youtube/'+crypto.createHash('sha256').update(c.channel+':'+m.contentId).digest('hex')+'.json';
 const state={version:1,contentId:m.contentId,sha256:m.sha256,attemptedAt:new Date().toISOString(),status:'attempted'};
 // Do not remove an attempt lock after an ambiguous upload result. Inspect Studio first.
 const b=await blob.put(key,JSON.stringify(state),{access:'private',token:c.blob,addRandomSuffix:false,allowOverwrite:false,contentType:'application/json',abortSignal:AbortSignal.timeout(4000)});
 if(!b.etag)throw Error('lock etag unavailable');
 return {blob,key,state,etag:b.etag};
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({ok:true,beta:true,configured:false,enabled:false,automaticPublishing:false});
 return res.status(503).json({error:'개발용 베타: 실제 외부 API 연결 및 수익 기능은 비활성화되어 있습니다.',beta:true});
 const c=cfg();
 if(req.method==='GET')return res.status(200).json({ok:true,configured:configured(c),privacy:'private-only',automaticPublishing:false});
 if(req.method!=='POST')return res.status(405).json({error:'POST only'});
 if(!authorized(req))return res.status(401).json({error:'관리자 인증 필요'});
 if(!configured(c))return res.status(503).json({error:'YouTube OAuth 및 비공개 업로드 기록 저장소 설정 필요'});
 let d=req.body;try{if(typeof d==='string'){if(d.length>1000)throw Error();d=JSON.parse(d)}if(!d||!['verify','upload'].includes(d.action))throw Error()}catch{return res.status(400).json({error:'요청 형식 오류'})}
 let stage='channel';
 try{
  const token=await access(c);await verifyChannel(fetch,token,c.channel);
  if(d.action==='verify')return res.status(200).json({ok:true,channelId:c.channel,privacy:'private-only'});
  stage='asset';const a=await asset();
  if(d.confirm!==true||d.contentId!==a.manifest.contentId||d.sha256!==a.manifest.sha256)return res.status(409).json({error:'현재 영상 검수·해시 확인 필요'});
  stage='lock';const l=await lock(c,a.manifest);
  stage='upload';const u=uploadBody(a);
  const r=await fetch('https://youtube.googleapis.com/upload/youtube/v3/videos?part=snippet,status&uploadType=multipart&notifySubscribers=false',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':u.contentType},body:u.body,redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('upload response');
  const result=await r.json();if(!/^[A-Za-z0-9_-]{11}$/.test(result.id||'')||result.status?.privacyStatus!=='private'||result.snippet?.channelId!==c.channel)throw Error('unverified result');
  stage='record';await l.blob.put(l.key,JSON.stringify({...l.state,status:'uploaded',videoId:result.id}),{access:'private',token:c.blob,addRandomSuffix:false,allowOverwrite:true,ifMatch:l.etag,contentType:'application/json',abortSignal:AbortSignal.timeout(4000)});
  return res.status(200).json({ok:true,videoId:result.id,privacy:'private',studioUrl:'https://studio.youtube.com/video/'+result.id+'/edit'});
 }catch(e){
  const messages={channel:'채널 인증 실패 또는 연결 채널 ID 불일치',asset:'영상 파일 검증 실패',lock:'이미 업로드 시도했거나 중복 방지 저장소를 확인할 수 없습니다. Studio에서 확인하세요.',upload:'업로드 완료 여부를 확인할 수 없습니다. 재시도하지 말고 Studio에서 확인하세요.',record:'업로드 기록 저장 실패. Studio에서 영상이 생성됐는지 확인하세요.'};
  return res.status(stage==='lock'?409:502).json({error:messages[stage],stage});
 }
};