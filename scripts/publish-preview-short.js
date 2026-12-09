'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:child_process');
const {fingerprint}=require('./daily-short.js');const {buildScript}=require('../shorts-engine.js');
const dir=process.argv[2];if(!dir)throw Error('missing artifact directory');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const draft=read(dir+'/draft.json'),ledger=read('generated/shorts-history.json'),checks=read(dir+'/check.json');
const entry=ledger.entries.find(e=>e.date===draft.date&&e.contentId===draft.contentId&&e.fingerprint===draft.fingerprint);
const expected=buildScript({key:draft.key,variant:draft.variant},draft.date);
if(!entry||!expected||fingerprint(draft)!==entry.fingerprint||fingerprint(expected)!==entry.fingerprint||draft.title!==expected.title||checks.status!=='technical-pass'||checks.audio!==false||checks.key!==draft.key||checks.date!==draft.date)throw Error('unverified draft');
const video=dir+'/short.mp4',bytes=fs.readFileSync(video);
if(bytes.length<1024||bytes.length>5000000)throw Error('invalid MP4 size');
const probe=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',video],{encoding:'utf8'}));
const v=probe.streams[0];if(probe.streams.length!==1||v.codec_type!=='video'||v.codec_name!=='h264'||v.width!==720||v.height!==1280||Math.abs(Number(probe.format.duration)-12)>.15)throw Error('invalid video specification');
cp.execFileSync('ffmpeg',['-v','error','-xerror','-i',video,'-f','null','-'],{stdio:'pipe'});
const path='generated/latest-short.json';
if(fs.existsSync(path)){const prev=read(path);const day=s=>s.split('.').map(x=>Number(x.trim())).reduce((a,b)=>a*100+b,0);if(day(prev.date)>day(draft.date))throw Error('stale video');if(prev.contentId===draft.contentId&&prev.date===draft.date){if(crypto.createHash('sha256').update(Buffer.from(fs.readFileSync('generated/latest-short.b64','utf8'),'base64')).digest('hex')!==prev.sha256)throw Error('existing video checksum mismatch');console.log('Already published to preview');process.exit(0)}}
const manifest={version:1,status:'preview-ready',date:draft.date,key:draft.key,contentId:draft.contentId,title:draft.title,duration:12,width:720,height:1280,audio:false,video:'/generated/latest-short.b64',encoding:'base64',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),runId:entry.runId,review:'technical-only'};
fs.writeFileSync('generated/latest-short.b64',bytes.toString('base64')+'\n');fs.writeFileSync(path,JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));
