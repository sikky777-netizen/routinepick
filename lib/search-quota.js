'use strict';
const {randomUUID}=require('node:crypto');
const LIMIT=8,PUBLIC_LIMIT=6,WINDOW=61*60*1000; // conservative extra minute for in-flight requests/clock skew
const PATH='routinepick-internal/coupang-search-quota-v1.json';
function nextState(raw,now,publicRequest=false){
 if(!raw||raw.version!==1||!Array.isArray(raw.times)||raw.times.length>LIMIT||raw.times.some(t=>!Number.isSafeInteger(t)||t<0||t>now+60000))throw Error('invalid quota state');
 const publicRaw=raw.publicTimes??[];
 if(!Array.isArray(publicRaw)||publicRaw.length>PUBLIC_LIMIT||publicRaw.some(t=>!Number.isSafeInteger(t)||t<0||t>now+60000))throw Error('invalid public quota state');
 const publicTimes=publicRaw.filter(t=>now-t<WINDOW).sort((a,b)=>a-b);
 const times=raw.times.filter(t=>now-t<WINDOW).sort((a,b)=>a-b);
 if(times.length>=LIMIT)return {allowed:false,remaining:0,retryAfter:Math.max(1,Math.ceil((times[0]+WINDOW-now)/1000))};
 if(publicRequest&&publicTimes.length>=PUBLIC_LIMIT)return {allowed:false,remaining:0,retryAfter:Math.max(1,Math.ceil((publicTimes[0]+WINDOW-now)/1000))};
 return {allowed:true,remaining:LIMIT-times.length-1,state:{version:1,times:[...times,now],publicTimes:publicRequest?[...publicTimes,now]:publicTimes,nonce:randomUUID()}};
}
async function reserve(store,clock=Date.now,publicRequest=false){
 for(let i=0;i<4;i++){
  const current=await store.read();
  const choice=nextState(current?.state??{version:1,times:[]},clock(),publicRequest);
  if(!choice.allowed)return choice;
  if(await store.write(choice.state,current))return {allowed:true,remaining:choice.remaining};
 }
 throw Error('quota conflict');
}
function blobStore(token,blob,path=PATH){
 const opts={token,abortSignal:AbortSignal.timeout(4000)};
 const accessOf=url=>new URL(url).hostname.includes('.private.blob.')?'private':'public';
 return {
  async read(){
   let h;try{h=await blob.head(path,{token,abortSignal:AbortSignal.timeout(4000)})}catch(e){if(e instanceof blob.BlobNotFoundError)return null;throw e}
   if(!h.etag)throw Error('missing quota etag');
   const access=accessOf(h.url),g=await blob.get(path,{access,token,abortSignal:AbortSignal.timeout(4000)});
   if(!g||g.statusCode!==200||!g.stream||!g.blob?.etag)throw Error('quota read failed');
   if(g.blob.size>4096)throw Error('quota too large');
   const state=JSON.parse(await new Response(g.stream).text());
   return {state,etag:g.blob.etag,access};
  },
  async write(state,current){
   const body=JSON.stringify(state),options={token,contentType:'application/json',addRandomSuffix:false,allowOverwrite:!!current,abortSignal:AbortSignal.timeout(4000),...(current?{ifMatch:current.etag}:{})};
   const access=current?.access||process.env.ROUTINEPICK_QUOTA_BLOB_ACCESS||'public';
   try{await blob.put(path,body,{...options,access});return true}catch(e){
    if(e instanceof blob.BlobPreconditionFailedError)return false;
    if(!current){
      // A concurrent first writer may have created the fixed pathname. Never overwrite without an ETag.
      try{await blob.head(path,{token,abortSignal:AbortSignal.timeout(4000)});return false}catch(headError){if(!(headError instanceof blob.BlobNotFoundError))throw headError}
      // An existing private store may reject an initial public write. Try the alternate access only for an explicit mismatch.
      if(!process.env.ROUTINEPICK_QUOTA_BLOB_ACCESS&&/private|public|access/i.test(String(e.message))){await blob.put(path,body,{...options,access:access==='public'?'private':'public'});return true}
    }
    throw e;
   }
  }
 };
}
async function reserveSearch(publicRequest=false){
 const token=process.env.BLOB_READ_WRITE_TOKEN;
 if(!token)throw Error('quota storage missing');
 const blob=await import('@vercel/blob');
 return reserve(blobStore(token,blob),Date.now,publicRequest);
}
async function reserveReport(){
 const token=process.env.BLOB_READ_WRITE_TOKEN;
 if(!token)throw Error('quota storage missing');
 const blob=await import('@vercel/blob');
 return reserve(blobStore(token,blob,'routinepick-internal/coupang-report-quota-v1.json'));
}
module.exports={LIMIT,PUBLIC_LIMIT,WINDOW,nextState,reserve,reserveSearch,reserveReport};
