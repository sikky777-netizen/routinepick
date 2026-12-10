'use strict';
const crypto=require('node:crypto');
const {buildScript}=require('../shorts-engine');
function validateAsset(m,encoded){
 if(!m||m.version!==1||m.status!=='preview-ready'||m.video!=='/generated/latest-short.b64'||m.encoding!=='base64'||m.width!==720||m.height!==1280||!(m.audio===true&&Number.isFinite(m.duration)&&m.duration>=4&&m.duration<=36||m.audio===false&&m.duration===12)||!/^[a-f0-9]{64}$/.test(m.sha256)||typeof m.contentId!=='string'||!/^([a-z]+)-v[1-5]$/.test(m.contentId)||typeof m.date!=='string'||!/^\d{4}\. \d{1,2}\. \d{1,2}$/.test(m.date))throw Error('invalid manifest');
 const [key,v]=m.contentId.split('-v'),draft=buildScript({key,variant:Number(v)},m.date);
 if(!draft||key!==m.key||draft.title!==m.title||typeof encoded!=='string'||encoded.length>7000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded.trim()))throw Error('invalid asset');
 const bytes=Buffer.from(encoded.trim(),'base64');
 if(bytes.length<1024||bytes.length>5000000||bytes.subarray(4,8).toString()!=='ftyp'||crypto.createHash('sha256').update(bytes).digest('hex')!==m.sha256)throw Error('checksum mismatch');
 return {manifest:m,draft,bytes};
}
function metadata(asset){
 const {manifest:m,draft}=asset;
 const title=m.title+' | 루틴픽 #Shorts';
 const description=[draft.scenes[2].caption,draft.disclosure,'','생활비 절약을 위한 자체 제작 소비 가이드입니다.','상품 비교는 채널 프로필의 루틴픽 링크에서 확인하세요.','정식 사이트 출시 후 이용: https://routinepick.com/?guide='+encodeURIComponent(m.key)+'#compare','루틴픽에는 제휴 광고가 포함되며 인정된 구매를 통해 수수료를 받을 수 있습니다.','#루틴픽 #생활비절약 #생활용품 #Shorts'].join('\n');
 return {snippet:{title,description,categoryId:'26',defaultLanguage:'ko'},status:{privacyStatus:'private',selfDeclaredMadeForKids:false}};
}
function uploadBody(asset){
 const boundary='rp_'+crypto.randomBytes(20).toString('hex');
 const first=Buffer.from('--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata(asset))+'\r\n--'+boundary+'\r\nContent-Type: video/mp4\r\n\r\n');
 return {contentType:'multipart/related; boundary='+boundary,body:Buffer.concat([first,asset.bytes,Buffer.from('\r\n--'+boundary+'--\r\n')])};
}
async function verifyChannel(fetcher,token,expected){
 const r=await fetcher('https://youtube.googleapis.com/youtube/v3/channels?part=id&mine=true',{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('channel verification failed');
 const d=await r.json();
 if(!Array.isArray(d.items)||d.items.length!==1||d.items[0].id!==expected)throw Error('channel mismatch');
 return true;
}
module.exports={validateAsset,metadata,uploadBody,verifyChannel};