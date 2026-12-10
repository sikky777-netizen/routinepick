const crypto = require('node:crypto');
const {reserveSearch,LIMIT,PUBLIC_LIMIT}=require('../lib/search-quota');
const {weeklyKeyword}=require('../lib/weekly-public');
const {analyzeProduct,recommendProducts,filterProducts} = require('../lib/product-analysis');
module.exports = async function(req,res) {
  res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({ok:true,beta:true,configured:false,enabled:false,automaticPublishing:false});
 return res.status(503).json({error:'개발용 베타: 실제 외부 API 연결 및 수익 기능은 비활성화되어 있습니다.',beta:true});
  if(req.method === 'GET') return res.status(200).json({ok:true,version:'recommendation-v9',publicLimit:PUBLIC_LIMIT,quotaConfigured:!!process.env.BLOB_READ_WRITE_TOKEN,quotaLimit:LIMIT,quotaWindowMinutes:61,policy:'exact-name-pack-candidates',weeklyPublishing:'on-demand',productStorage:false});
  if(req.method !== 'POST') return res.status(405).json({error:'POST 요청만 가능합니다.'});
  let body=req.body; if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({error:'잘못된 JSON 요청'})}}
  const publicRequest=body?.public===true;
  let keyword;
  if(publicRequest){
    // Public route is restricted to this week's six categories; no arbitrary search.
    keyword=weeklyKeyword(body.key);
    if(!keyword)return res.status(400).json({error:'이번 주 추천 상품군만 조회할 수 있습니다.'});
    const origin=req.headers.origin;
    if(!origin||origin!=='https://'+req.headers.host)return res.status(403).json({error:'홈페이지에서 조회하세요.'});
  }else{
    const token=process.env.ROUTINEPICK_ADMIN_TOKEN || '';
    const provided=String(req.headers['x-routinepick-admin-token'] || req.headers.authorization || '').replace(/^Bearer /,'');
    if(!token || !provided || !crypto.timingSafeEqual(crypto.createHash('sha256').update(token).digest(),crypto.createHash('sha256').update(provided).digest())) return res.status(401).json({error:'관리자 인증이 필요합니다.'});
    keyword=typeof body?.keyword==='string'?body.keyword.trim():'';
    if(!keyword||keyword.length>80)return res.status(400).json({error:'검색어를 확인하세요.'});
  }
  const access=process.env.COUPANG_ACCESS_KEY, secret=process.env.COUPANG_SECRET_KEY;
  if(!access||!secret) return res.status(503).json({error:'쿠팡 API 키 설정이 필요합니다.'});
  let quota;try{quota=await reserveSearch(publicRequest)}catch(e){console.warn('coupang quota unavailable');return res.status(503).json({error:'호출 한도 보호 저장소 확인 실패 · 쿠팡 요청을 보내지 않았습니다.',stage:'quota-unavailable'})}
  if(!quota.allowed){res.setHeader('Retry-After',String(quota.retryAfter));return res.status(429).json({error:'최근 61분 조회 한도에 도달했습니다. '+Math.ceil(quota.retryAfter/60)+'분 후 다시 조회하세요.',stage:'quota-limit',retryAfter:quota.retryAfter,remaining:0})}
  const path='/v2/providers/affiliate_open_api/apis/openapi/products/search';
  const limit=publicRequest||body?.limit===10?10:5;
  const query='keyword='+encodeURIComponent(keyword)+'&limit='+limit;
  const date=new Date().toISOString().slice(2,19).replace(/[-:]/g,'')+'Z';
  const signature=crypto.createHmac('sha256',secret).update(date+'GET'+path+query).digest('hex');
  try {
    const result=await fetch('https://api-gateway.coupang.com'+path+'?'+query,{headers:{Authorization:'CEA algorithm=HmacSHA256, access-key='+access+', signed-date='+date+', signature='+signature},redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!result.ok) { console.warn('coupang-search upstream HTTP',result.status); const hint=result.status===429?'호출 한도 초과 가능성':([401,403].includes(result.status)?'API 인증 또는 권한 확인 필요':'쿠팡 응답 오류'); return res.status(502).json({error:hint+' (HTTP '+result.status+')',stage:'upstream-http',upstreamStatus:result.status}); }
    const data=await result.json();
    if(String(data.rCode)!=='0') {const code=String(data.rCode??'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,30);console.warn('coupang-search upstream code',code);return res.status(502).json({error:'쿠팡 API 오류 (코드 '+code+'). 승인 및 호출 한도를 확인하세요.',stage:'upstream-code',upstreamCode:code});}
    if(!Array.isArray(data.data?.productData))return res.status(502).json({error:'쿠팡 응답에 상품 목록이 없습니다.',stage:'response-schema'}); const items=data.data.productData;
    const safeUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&(u.hostname==='coupang.com'||u.hostname.endsWith('.coupang.com')||u.hostname==='coupa.ng')?u.href:null;}catch{return null;}};
    const safeImage=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&(u.hostname==='coupangcdn.com'||u.hostname.endsWith('.coupangcdn.com')||u.hostname==='coupang.com'||u.hostname.endsWith('.coupang.com'))?u.href:null;}catch{return null;}};
    const products=items.filter(x=>x&&typeof x==='object').map(x=>({id:String(x.productId??''),name:String(x.productName||''),price:Number(x.productPrice),url:safeUrl(x.productUrl),image:safeImage(x.productImage),analysis:analyzeProduct(x.productName,x.productPrice,keyword)}));
    const selection=filterProducts(products),accepted=selection.accepted,invalid=items.length-products.length;
    const excluded=selection.excluded+invalid,exclusionReasons=[...selection.reasons,...(invalid?[{reason:'유효하지 않은 상품 응답',count:invalid}]:[])];
    console.info('coupang-search success',JSON.stringify({received:items.length,accepted:accepted.length,excluded}));
    const recommendations=recommendProducts(accepted);
    if(publicRequest)return res.status(200).json({recommendations:recommendations.filter(x=>x.analysis.category===body.key).slice(0,3).map(x=>({id:x.id,name:x.name,price:x.price,url:x.url,analysis:x.analysis,roles:x.roles,groupSize:x.groupSize})),checkedAt:new Date().toISOString(),comparisonVerified:false});
    return res.status(200).json({items:accepted,recommendations,comparisonVerified:false,comparisonBasis:'exact-name-pack-candidates',requestedLimit:limit,remainingCalls:quota.remaining,quotaLimit:LIMIT,received:items.length,accepted:accepted.length,excluded,exclusionReasons,images:accepted.filter(x=>x.image).length,checkedAt:new Date().toISOString()});
  } catch(e){console.warn('coupang-search request failed',e?.name==='TimeoutError'?'timeout':'network or response');return res.status(502).json({error:'쿠팡 API 연결에 실패했습니다.'});}
};