'use strict';
// Authenticate with a short-lived GitHub OIDC token. Do not persist or print credentials.
const fs = require('node:fs/promises');
const path = require('node:path');
const {buildScript} = require('../shorts-engine');
async function json(url, options, step) {
  const r = await fetch(url, {...options, redirect:'error', signal:AbortSignal.timeout(20000)});
  if (!r.ok) throw Error(step + ' HTTP ' + r.status);
  return r.json();
}
async function main() {
  const [draftPath, out] = process.argv.slice(2);
  const e = process.env;
  const provider=e.RP_SHORTS_WIF_PROVIDER, email=e.RP_SHORTS_TTS_SERVICE_ACCOUNT, project=e.RP_SHORTS_GCP_PROJECT;
  if(!/^projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(provider||'') ||
     !/^[a-z][a-z0-9-]{4,29}$/.test(project||'') ||
     !/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(email||''))
    throw Error('Configure the three RP_SHORTS Google WIF variables before enabling audio publishing');
  if (!e.ACTIONS_ID_TOKEN_REQUEST_URL || !e.ACTIONS_ID_TOKEN_REQUEST_TOKEN) throw Error('GitHub OIDC unavailable (id-token: write required)');
  const d=JSON.parse(await fs.readFile(draftPath,'utf8'));
  const expected=buildScript({key:d.key,variant:d.variant},d.date);
  if(!expected || expected.contentId!==d.contentId || expected.scenes.length!==4 ||
     expected.scenes.some((s,i)=>s.voice!==d.scenes?.[i]?.voice || !s.voice || s.voice.length>200))
    throw Error('Invalid narration draft');
  const audience='//iam.googleapis.com/'+provider, u=new URL(e.ACTIONS_ID_TOKEN_REQUEST_URL);
  if(u.protocol!=='https:') throw Error('Invalid OIDC endpoint');
  // Must match the provider's default audience or its explicitly configured allowed audience.
  u.searchParams.set('audience','https:'+audience);
  const jwt=(await json(u,{headers:{Authorization:'Bearer '+e.ACTIONS_ID_TOKEN_REQUEST_TOKEN}},'GitHub OIDC')).value;
  if(!jwt) throw Error('GitHub OIDC token missing');
  const scope='https://www.googleapis.com/auth/cloud-platform';
  const federated=(await json('https://sts.googleapis.com/v1/token',{method:'POST',body:new URLSearchParams({
    grant_type:'urn:ietf:params:oauth:grant-type:token-exchange', audience, scope,
    requested_token_type:'urn:ietf:params:oauth:token-type:access_token',
    subject_token_type:'urn:ietf:params:oauth:token-type:jwt',subject_token:jwt
  })},'Google STS')).access_token;
  if(!federated) throw Error('Google STS token missing');
  const access=(await json('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(email)+':generateAccessToken',{
    method:'POST',headers:{Authorization:'Bearer '+federated,'Content-Type':'application/json'},
    body:JSON.stringify({scope:[scope],lifetime:'600s'})
  },'Google IAM')).accessToken;
  if(!access) throw Error('Google access token missing');
  await fs.mkdir(out,{recursive:true});
  for(const [i,s] of expected.scenes.entries()){
    const data=await json('https://texttospeech.googleapis.com/v1/text:synthesize',{
      method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json','x-goog-user-project':project},
      body:JSON.stringify({input:{text:s.voice},voice:{languageCode:'ko-KR',name:'ko-KR-Neural2-A'},audioConfig:{audioEncoding:'LINEAR16',speakingRate:1.08,sampleRateHertz:24000}})
    },'Google TTS scene '+(i+1));
    if(typeof data.audioContent!=='string'||data.audioContent.length>1500000) throw Error('Invalid TTS response');
    const wav=Buffer.from(data.audioContent,'base64');
    if(wav.length<1024||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE') throw Error('Invalid narration WAV');
    await fs.writeFile(path.join(out,'scene-'+i+'.wav'),wav);
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
