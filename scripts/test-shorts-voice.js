'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {chromium}=require('playwright');
const {layout}=require('../shorts-voice-track');
const {buildScript}=require('../shorts-engine');
assert.equal(layout([1,2,3,1])[1].start,2.08);
for(const bad of [[1,2,3],[2,2,3,1],[1,3,3,1],[1,2,5,1],[1,2,3,2],[0,2,3,1],[NaN,2,3,1]])assert.throws(()=>layout(bad));
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage();
 await page.setContent('<canvas id="c" width="720" height="1280"></canvas>');
 await page.addScriptTag({path:'shorts-voice-track.js'});await page.addScriptTag({path:'shorts-video.js'});
 const result=await page.evaluate(async d=>{
  const c=new OfflineAudioContext(1,48000,48000),buffers=[];
  for(let i=0;i<4;i++){const b=c.createBuffer(1,48000,48000),arr=b.getChannelData(0);for(let j=0;j<arr.length;j++)arr[j]=.2*Math.sin(2*Math.PI*(220+i*100)*j/48000);buffers.push(b)}
  const combined=await RoutineVoiceTrack.assemble(buffers);const v=combined.getChannelData(0);
  if(combined.duration!==12||v.length!==576000)throw Error('track length');
  const max=(a,b)=>{let m=0;for(let j=Math.floor(a*48000);j<Math.floor(b*48000);j++)m=Math.max(m,Math.abs(v[j]));return m};
  for(const t of [0,2,5,10]){if(max(t+.15,t+.9)<.05||max(t,t+.06)>.0001||max(t+1.2,t+1.5)>.0001)throw Error('scene audio sync '+t)}
  // Check real decode with a generated one-second PCM WAV; no speech service call.
  const bytes=new ArrayBuffer(44+96000),dv=new DataView(bytes),str=(i,s)=>{for(let j=0;j<s.length;j++)dv.setUint8(i+j,s.charCodeAt(j))};
  str(0,'RIFF');dv.setUint32(4,bytes.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,48000,true);dv.setUint32(28,96000,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);str(36,'data');dv.setUint32(40,96000,true);
  const decoded=await RoutineVoiceTrack.decode(new Blob([bytes],{type:'audio/wav'}));if(Math.abs(decoded.duration-1)>.001)throw Error('decode');
  const r=await RoutineVideo.record(document.getElementById('c'),d,{audioBuffer:combined});return {ext:r.extension,audio:r.audio,bytes:[...new Uint8Array(await r.blob.arrayBuffer())]};
 },buildScript({key:'kitchen',variant:2},'2026. 12. 10'));
 assert.equal(result.audio,true);const file='/tmp/routinepick-layout/voice-test.'+result.ext;fs.writeFileSync(file,Buffer.from(result.bytes));
 const p=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8'}));assert.equal(p.streams.filter(x=>x.codec_type==='audio').length,1);const v=p.streams.find(x=>x.codec_type==='video');assert.equal(v.width,720);assert.equal(v.height,1280);
 const dur=Number(p.format.duration);if(Number.isFinite(dur))assert.ok(Math.abs(dur-12)<.7);cp.execFileSync('ffmpeg',['-v','error','-xerror','-i',file,'-f','null','-']);
 console.log(JSON.stringify({audio:'pass',sceneSync:'pass',localWavDecode:'pass',codec:p.streams.map(x=>x.codec_name),duration:Number.isFinite(dur)?dur:null,source:'synthetic tones, not AI narration'}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
