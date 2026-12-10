const crypto=require('node:crypto');
const {buildScript}=require('../shorts-engine.js');
const VOICE='ko-KR-Neural2-A',SCOPE='https://www.googleapis.com/auth/cloud-platform';
function config(){const e=process.env,p=e.GCP_PROJECT_ID,n=e.GCP_PROJECT_NUMBER,pool=e.GCP_WORKLOAD_IDENTITY_POOL_ID,provider=e.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID,email=e.GCP_SERVICE_ACCOUNT_EMAIL;
 if(!/^[a-z][a-z0-9-]{4,62}$/.test(p||'')||!/^\d{6,20}$/.test(n||'')||!(/^[a-z0-9-]{4,32}$/.test(pool||'')&&/^[a-z0-9-]{4,32}$/.test(provider||''))||typeof email!=='string'||!email.endsWith('@'+p+'.iam.gserviceaccount.com'))return null;
 return {p,email,audience:'//iam.googleapis.com/projects/'+n+'/locations/global/workloadIdentityPools/'+pool+'/providers/'+provider}}
function requestToken(req){const token=req.headers['x-vercel-oidc-token'];if(typeof token!=='string'||token.length>16000)return null;try{const parts=token.split('.');if(parts.length!==3)return null;const c=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));if(c.iss!=='https://oidc.vercel.com/onentop'||c.aud!=='https://vercel.com/onentop'||c.sub!=='owner:onentop:project:routinepick:environment:preview'||c.owner_id!=='team_V4eqZ1RrqaFOWAVBYWIorKAo'||c.project_id!=='prj_DXQDxkgf3rfSQ1dZlFdmsEevnkzF'||c.environment!=='preview'||!Number.isFinite(c.exp)||c.exp<=Date.now()/1000)return null;return token}catch{return null}}
function failure(stage,status){const e=Error(stage);e.stage=stage;e.status=status;return e}
async function jsonCall(url,opts,stage){let r;try{r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(8000)})}catch{throw failure(stage,0)}if(!r.ok)throw failure(stage,r.status);try{return await r.json()}catch{throw failure(stage,0)}}
async function access(c,token){
 // The local claim check is only a filter; Google STS cryptographically verifies the JWT.
 const sts=await jsonCall('https://sts.googleapis.com/v1/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',audience:c.audience,scope:SCOPE,requested_token_type:'urn:ietf:params:oauth:token-type:access_token',subject_token_type:'urn:ietf:params:oauth:token-type:jwt',subject_token:token})},'sts');
 if(typeof sts.access_token!=='string'||!sts.access_token)throw failure('sts',0);
 const iam=await jsonCall('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(c.email)+':generateAccessToken',{method:'POST',headers:{Authorization:'Bearer '+sts.access_token,'Content-Type':'application/json'},body:JSON.stringify({scope:[SCOPE],lifetime:'600s'})},'iam');
 if(typeof iam.accessToken!=='string'||!iam.accessToken)throw failure('iam',0);return iam.accessToken
}
function headers(c,token){return {Authorization:'Bearer '+token,'Content-Type':'application/json','x-goog-user-project':c.p}}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='GET')return res.status(200).json({ok:true,version:'shorts-tts-wif-v4',sceneSupport:true,provider:'google',auth:'wif',configured:Boolean(config()&&requestToken(req)),verifySupport:true});
 if(req.method!=='POST')return res.status(405).json({error:'POST 요청만 지원합니다.'});
 const secret=process.env.ROUTINEPICK_ADMIN_TOKEN||'',provided=String(req.headers['x-routinepick-admin-token']||'');
 const hash=x=>crypto.createHash('sha256').update(x).digest();
 if(!secret||!provided||!crypto.timingSafeEqual(hash(secret),hash(provided)))return res.status(401).json({error:'관리자 인증이 필요합니다.'});
 const c=config(),oidc=requestToken(req);if(!c||!oidc)return res.status(503).json({error:'Preview OIDC 설정 또는 토큰 확인 필요',stage:'oidc'});
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({error:'잘못된 요청'})}}
 if(body?.action==='verify'){try{const token=await access(c,oidc),v=await jsonCall('https://texttospeech.googleapis.com/v1/voices?languageCode=ko-KR',{method:'GET',headers:headers(c,token)},'voices');if(!Array.isArray(v.voices)||!v.voices.some(x=>x.name===VOICE))throw failure('voice',0);return res.status(200).json({ok:true,verified:true,voice:VOICE,auth:'wif',synthesized:false})}catch(e){return res.status(502).json({error:'인증 또는 음성 목록 확인 실패',stage:e.stage||'network',upstreamStatus:e.status||0})}}
 if(body?.confirm!==true||typeof body?.key!=='string'||!/^[a-z]{1,20}$/.test(body.key))return res.status(400).json({error:'음성 생성 확인 및 상품군이 필요합니다.'});
 const variant=body.variant===undefined?1:body.variant;if(!Number.isInteger(variant)||variant<1||variant>100)return res.status(400).json({error:'잘못된 대본 버전'});const draft=buildScript({key:body.key,variant},'');if(!draft||!Array.isArray(draft.scenes))return res.status(400).json({error:'지원하지 않는 대본입니다.'});
 const scene=body.scene;if(scene!==undefined&&(!Number.isInteger(scene)||scene<0||scene>3))return res.status(400).json({error:'잘못된 장면 번호'});
 const text=scene===undefined?draft.scenes.map(s=>s.voice).join(' '):draft.scenes[scene].voice;
 if(!text||text.length>200)return res.status(400).json({error:'대본 길이 제한 초과'});
 try{
 const token=await access(c,oidc);const d=await jsonCall('https://texttospeech.googleapis.com/v1/text:synthesize',{method:'POST',headers:headers(c,token),body:JSON.stringify({input:{text},voice:{languageCode:'ko-KR',name:VOICE},audioConfig:{audioEncoding:'MP3',speakingRate:1.08}})},'synthesize');if(typeof d.audioContent!=='string'||d.audioContent.length>4*1024*1024)throw failure('synthesize',0);const bytes=Buffer.from(d.audioContent,'base64');if(!bytes.length||bytes.length>3*1024*1024)return res.status(502).json({error:'음성 응답 크기 오류'});
 res.setHeader('Content-Type','audio/mpeg');return res.status(200).send(bytes);
 }catch(e){return res.status(502).json({error:'Google TTS 연결 실패 또는 응답 시간 초과',stage:e.stage||'network',upstreamStatus:e.status||0});}
};
