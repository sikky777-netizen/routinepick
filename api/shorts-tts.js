const crypto=require('node:crypto');
const {buildScript}=require('../shorts-engine.js');
function credentials(){try{const c=JSON.parse(process.env.GOOGLE_TTS_CREDENTIALS||'');if(c.type!=='service_account'||typeof c.client_email!=='string'||!c.client_email.endsWith('.gserviceaccount.com')||typeof c.private_key!=='string'||!c.private_key.includes('BEGIN PRIVATE KEY')||typeof c.project_id!=='string'||!/^[a-z0-9][a-z0-9-]{3,62}$/.test(c.project_id))return null;return c}catch{return null}}
async function googleAudio(c,text){const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const unsigned=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:c.client_email,scope:'https://www.googleapis.com/auth/cloud-platform',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+600});const jwt=unsigned+'.'+crypto.sign('RSA-SHA256',Buffer.from(unsigned),c.private_key).toString('base64url');const auth=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt}),redirect:'error',signal:AbortSignal.timeout(8000)});if(!auth.ok)return {error:'Google 인증 실패 (HTTP '+auth.status+'). 서비스 계정 키를 확인하세요.'};const a=await auth.json();if(typeof a.access_token!=='string')return {error:'Google 인증 응답 오류'};const voice='ko-KR-Neural2-A';const resp=await fetch('https://texttospeech.googleapis.com/v1/text:synthesize',{method:'POST',headers:{Authorization:'Bearer '+a.access_token,'Content-Type':'application/json','x-goog-user-project':c.project_id},body:JSON.stringify({input:{text},voice:{languageCode:'ko-KR',name:voice},audioConfig:{audioEncoding:'MP3',speakingRate:1.08}}),redirect:'error',signal:AbortSignal.timeout(12000)});if(!resp.ok)return {error:'Google TTS 생성 실패 (HTTP '+resp.status+'). API 활성화·결제·서비스 사용 권한을 확인하세요.'};const d=await resp.json();if(typeof d.audioContent!=='string'||d.audioContent.length>4*1024*1024)return {error:'음성 응답 형식 오류'};return {bytes:Buffer.from(d.audioContent,'base64')}}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({ok:true,beta:true,configured:false,enabled:false,automaticPublishing:false});
 return res.status(503).json({error:'개발용 베타: 실제 외부 API 연결 및 수익 기능은 비활성화되어 있습니다.',beta:true});res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='GET')return res.status(200).json({ok:true,version:'shorts-tts-v3',sceneSupport:true,provider:'google',configured:Boolean(credentials())});
 if(req.method!=='POST')return res.status(405).json({error:'POST 요청만 지원합니다.'});
 const secret=process.env.ROUTINEPICK_ADMIN_TOKEN||'',provided=String(req.headers['x-routinepick-admin-token']||'');
 const hash=x=>crypto.createHash('sha256').update(x).digest();
 if(!secret||!provided||!crypto.timingSafeEqual(hash(secret),hash(provided)))return res.status(401).json({error:'관리자 인증이 필요합니다.'});
 const c=credentials();if(!c)return res.status(503).json({error:'Google 서비스 계정 JSON 환경변수 설정이 필요합니다.'});
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({error:'잘못된 요청'})}}
 if(body?.confirm!==true||typeof body?.key!=='string'||!/^[a-z]{1,20}$/.test(body.key))return res.status(400).json({error:'음성 생성 확인 및 상품군이 필요합니다.'});
 const variant=body.variant===undefined?1:body.variant;if(!Number.isInteger(variant)||variant<1||variant>100)return res.status(400).json({error:'잘못된 대본 버전'});const draft=buildScript({key:body.key,variant},'');if(!draft||!Array.isArray(draft.scenes))return res.status(400).json({error:'지원하지 않는 대본입니다.'});
 const scene=body.scene;if(scene!==undefined&&(!Number.isInteger(scene)||scene<0||scene>3))return res.status(400).json({error:'잘못된 장면 번호'});
 const text=scene===undefined?draft.scenes.map(s=>s.voice).join(' '):draft.scenes[scene].voice;
 if(!text||text.length>200)return res.status(400).json({error:'대본 길이 제한 초과'});
 try{
 const result=await googleAudio(c,text);if(result.error)return res.status(502).json({error:result.error});const bytes=result.bytes;if(!bytes.length||bytes.length>3*1024*1024)return res.status(502).json({error:'음성 응답 크기 오류'});
 res.setHeader('Content-Type','audio/mpeg');return res.status(200).send(bytes);
 }catch(e){console.warn('shorts-tts network failure');return res.status(502).json({error:'Google TTS 연결 실패 또는 응답 시간 초과'});}
};
