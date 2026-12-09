const crypto = require('node:crypto');
module.exports = async function(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method !== 'POST') return res.status(405).json({error:'POST 요청만 가능합니다.'});
  const token=process.env.ROUTINEPICK_ADMIN_TOKEN || '';
  const provided=String(req.headers.authorization || '').replace(/^Bearer /,'');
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
    if(!result.ok) return res.status(502).json({error:'쿠팡 응답 오류 (HTTP '+result.status+'). API 승인·호출 한도를 확인하세요.'});
    const data=await result.json();
    if(String(data.rCode)!=='0') return res.status(502).json({error:'쿠팡 API 검색 실패. 승인 및 호출 한도를 확인하세요.'});
    const items=Array.isArray(data.data?.productData)?data.data.productData:[];
    const safeUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'&&(u.hostname==='coupang.com'||u.hostname.endsWith('.coupang.com'))?u.href:null;}catch{return null;}};
    return res.status(200).json({items:items.map(x=>({id:String(x.productId),name:String(x.productName||''),price:Number(x.productPrice),url:safeUrl(x.productUrl)})).filter(x=>x.name&&Number.isFinite(x.price)&&x.price>0&&x.url),checkedAt:new Date().toISOString()});
  } catch(e){return res.status(502).json({error:'쿠팡 API 연결에 실패했습니다.'});}
};