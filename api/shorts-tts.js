const crypto=require('node:crypto');
const {buildScript}=require('../shorts-engine.js');
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='GET')return res.status(200).json({ok:true,version:'shorts-tts-v1',configured:Boolean(process.env.ELEVENLABS_API_KEY&&process.env.ELEVENLABS_VOICE_ID)});
 if(req.method!=='POST')return res.status(405).json({error:'POST 요청만 지원합니다.'});
 const secret=process.env.ROUTINEPICK_ADMIN_TOKEN||'',provided=String(req.headers['x-routinepick-admin-token']||'');
 const hash=x=>crypto.createHash('sha256').update(x).digest();
 if(!secret||!provided||!crypto.timingSafeEqual(hash(secret),hash(provided)))return res.status(401).json({error:'관리자 인증이 필요합니다.'});
 const api=process.env.ELEVENLABS_API_KEY,voice=process.env.ELEVENLABS_VOICE_ID;
 if(!api||!voice||!/^[a-zA-Z0-9_-]{8,80}$/.test(voice))return res.status(503).json({error:'ElevenLabs API 키 및 Voice ID 설정이 필요합니다.'});
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({error:'잘못된 요청'})}}
 if(body?.confirm!==true||typeof body?.key!=='string'||!/^[a-z]{1,20}$/.test(body.key))return res.status(400).json({error:'음성 생성 확인 및 상품군이 필요합니다.'});
 const draft=buildScript({key:body.key},'');if(!draft||!Array.isArray(draft.scenes))return res.status(400).json({error:'지원하지 않는 대본입니다.'});
 const text=draft.scenes.map(s=>s.voice).join(' ');
 if(!text||text.length>200)return res.status(400).json({error:'대본 길이 제한 초과'});
 try{
 const upstream=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(voice)+'?output_format=mp3_44100_128',{method:'POST',headers:{'xi-api-key':api,'Content-Type':'application/json',Accept:'audio/mpeg'},body:JSON.stringify({text,model_id:'eleven_multilingual_v2'}),redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!upstream.ok){const status=upstream.status;console.warn('shorts-tts upstream HTTP',status);return res.status(502).json({error:'ElevenLabs 음성 생성 실패 (HTTP '+status+'). 키 권한·크레딧·Voice ID를 확인하세요.'})}
 if(!/^audio\//i.test(upstream.headers.get('content-type')||''))return res.status(502).json({error:'음성 응답 형식 오류'});
 const bytes=Buffer.from(await upstream.arrayBuffer());if(!bytes.length||bytes.length>3*1024*1024)return res.status(502).json({error:'음성 응답 크기 오류'});
 res.setHeader('Content-Type','audio/mpeg');return res.status(200).send(bytes);
 }catch(e){console.warn('shorts-tts network failure');return res.status(502).json({error:'ElevenLabs 연결 실패 또는 응답 시간 초과'});}
};
