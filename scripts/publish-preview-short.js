'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:child_process');
const {fingerprint}=require('./daily-short.js');const {buildScript}=require('../shorts-engine.js');
const dir=process.argv[2];if(!dir)throw Error('missing artifact directory');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const draft=read(dir+'/draft.json'),ledger=read('generated/shorts-history.json'),checks=read(dir+'/check.json');
const entry=ledger.entries.find(e=>e.date===draft.date&&e.contentId===draft.contentId&&e.fingerprint===draft.fingerprint);
const expected=buildScript({key:draft.key,variant:draft.variant},draft.date);
if(!entry||!expected||fingerprint(draft)!==entry.fingerprint||fingerprint(expected)!==entry.fingerprint||draft.title!==expected.title||checks.status!=='technical-pass'||checks.audio!==true||checks.key!==draft.key||checks.date!==draft.date)throw Error('unverified draft');
const video=dir+'/short.mp4',bytes=fs.readFileSync(video);
if(bytes.length<1024||bytes.length>5000000)throw Error('invalid MP4 size');
const probe=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',video],{encoding:'utf8'}));
const v=probe.streams.find(s=>s.codec_type==='video'), a=probe.streams.find(s=>s.codec_type==='audio');
const duration=Number(probe.format.duration), ends=checks.sceneEnds;
if(probe.streams.length!==2||v?.codec_name!=='h264'||v.width!==720||v.height!==1280||a?.codec_name!=='aac'||
   !Number.isFinite(duration)||duration<4||duration>36||!Number.isFinite(checks.duration)||Math.abs(duration-checks.duration)>.15||
   !Number.isFinite(Number(a.duration))||Math.abs(duration-Number(a.duration))>.2||
   !Array.isArray(ends)||ends.length!==4||!ends.every((t,i)=>Number.isFinite(t)&&t-(ends[i-1]||0)>=.99)||Math.abs(ends[3]-duration)>.15)
 throw Error('invalid voiced video specification');
cp.execFileSync('ffmpeg',['-v','error','-xerror','-i',video,'-f','null','-'],{stdio:'pipe'});
for(let i=0;i<4;i++){
 const start=ends[i-1]||0, pcm=cp.execFileSync('ffmpeg',['-v','error','-ss',String(start),'-i',video,'-t',String(ends[i]-start),'-map','0:a:0','-ac','1','-ar','24000','-f','s16le','-']);
 let squares=0,peak=0;
 for(let j=0;j+1<pcm.length;j+=2){const value=pcm.readInt16LE(j);squares+=value*value;peak=Math.max(peak,Math.abs(value));}
 if(!pcm.length||peak<300||squares/(pcm.length/2)<5000)throw Error('silent narration at scene '+(i+1));
}
const path='generated/latest-short.json';
if(fs.existsSync(path)){const prev=read(path);const day=s=>s.split('.').map(x=>Number(x.trim())).reduce((a,b)=>a*100+b,0);if(day(prev.date)>day(draft.date))throw Error('stale video');if(prev.audio===true&&prev.contentId===draft.contentId&&prev.date===draft.date){if(crypto.createHash('sha256').update(Buffer.from(fs.readFileSync('generated/latest-short.b64','utf8'),'base64')).digest('hex')!==prev.sha256)throw Error('existing video checksum mismatch');console.log('Already published to preview');process.exit(0)}}
const manifest={version:1,status:'preview-ready',date:draft.date,key:draft.key,contentId:draft.contentId,title:draft.title,duration:checks.duration,width:720,height:1280,audio:true,video:'/generated/latest-short.b64',encoding:'base64',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),runId:entry.runId,review:'technical-only'};
fs.writeFileSync('generated/latest-short.b64',bytes.toString('base64')+'\n');fs.writeFileSync(path,JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));
