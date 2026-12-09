const crypto = require('node:crypto');
const {analyzeProduct} = require('../lib/product-analysis');
module.exports = async function(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method === 'GET') return res.status(200).json({ok:true,version:'analysis-v2'});
  if(req.method !== 'POST') return res.status(405).json({error:'POST 요청만 가능합니다.'});
  const token=process.env.ROUTINEPICK_ADMIN_TOKEN || '';
  const provided=String(req.headers['x-routinepick-admin-token'] || req.headers.authorization || '').replace(/^Bearer /,'');
  if(!token || !provided || !crypto.timingSafeEqual(crypto.createHash('sha256').update(token).digest(),crypto.createHash('sha256').update(provided).digest())) return res.status(401).json({error:'관리자 인증이 필요합니다.'});
  const keyword=typeof req.body?.keyword==='string'?req.body.keyword.trim():'';
  if(!keyword || keyword.length>80) return res.status(400).json({error:'검색어를 확인하세요.'});
  const access=process.env.COUPANG_ACCESS_KEY, secret=process.env.COUPANG_SECRET_KEY;
  if(!access||!secret) return res.status(503).json({error:'쿠팡 API 키 설정이 필요합니다.'});
  const path='/v2/providers/affiliate_open_api/apis/openapi/products/search';
  const query='keyword='+encodeURIComponent(keyword)+'&limit=5';
  const date=new Date().toISOString().slice(2,19).replace(/[-:]/g,'')+'Z';
  const signature=crypto.createHmac('sha256',secret).update(date+'GET'+path+query).digest('hex');
  try {
    const result=await fetch('https://api-gateway.coupang.com'+path+'?'+query,{headers:{Authorization:'CEA algorithm=HmacSHA256, access-key='+access+', signed-date='+date+', signature='+signature},signal:AbortSignal.timeout(10000)});
    if(!result.ok) { console.warn('coupang-search upstream HTTP',result.status); const hint=result.status===429?'호출 한도 초과 가능성':([401,403].includes(result.status)?'API 인증 또는 권한 확인 필요':'쿠팡 응답 오류'); return res.status(502).json({error:hint+' (HTTP '+result.status+')'}); }
    const data=await result.json();
    if(String(data.rCode)!=='0') {const code=String(data.rCode??'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,30);console.warn('coupang-search upstream code',code);return res.status(502).json({error:'쿠팡 API 오류 (코드 '+code+'). 승인 및 호출 한도를 확인하세요.'});}
    const items=Array.isArray(data.data?.productData)?data.data.productData:[];
    const safeUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'&&(u.hostname==='coupang.com'||u.hostname.endsWith('.coupang.com')||u.hostname==='coupa.ng')?u.href:null;}catch{return null;}};
    return res.status(200).json({items:items.map(x=>({id:String(x.productId),name:String(x.productName||''),price:Number(x.productPrice),url:safeUrl(x.productUrl),analysis:analyzeProduct(x.productName,x.productPrice,keyword)})).filter(x=>x.name&&Number.isFinite(x.price)&&x.price>0&&x.url),checkedAt:new Date().toISOString()});
  } catch(e){console.warn('coupang-search request failed',e?.name==='TimeoutError'?'timeout':'network or response');return res.status(502).json({error:'쿠팡 API 연결에 실패했습니다.'});}
};