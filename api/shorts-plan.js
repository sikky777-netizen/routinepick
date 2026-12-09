const {choose,fingerprint}=require('../scripts/daily-short.js');
const {buildScript,availableVariants}=require('../shorts-engine.js');
const ledger=require('../generated/shorts-history.json');
module.exports=(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(req.method!=='GET')return res.status(405).json({error:'GET only'});
try{const now=new Date(),selected=choose(now,ledger);
const entry=ledger.entries.find(e=>e.date===selected.date);
let draft=selected.skip?null:selected;
if(entry){const v=Number(entry.contentId.match(/-v(\d+)$/)?.[1]);const d=buildScript({key:entry.key,variant:v},entry.date);if(d&&fingerprint(d)===entry.fingerprint)draft=d;}
const allKeys=['paper','wipes','kitchen','pet','litter','beauty','laundry','trash','gloves','dehumid','lint','sponge','wrap','filter','toothpaste','soap','tissue','petbags','baby','drywipes','bodywash','lotion','handcream','sunscreen'];
const ids=allKeys.flatMap(k=>availableVariants(k).map(v=>k+'-v'+v));
const used=new Set([...ledger.reservedIds,...ledger.entries.map(e=>e.contentId)]);
return res.status(200).json({ok:true,draft,date:selected.date,state:entry?'rendered':draft?'planned':'skip',inventory:ids.length,remaining:ids.filter(x=>!used.has(x)).length,generated:ledger.entries.length,reserved:ledger.reservedIds.length,policy:'curated-fact-bank'});
}catch(e){return res.status(503).json({error:'기획 이력 확인 실패'})}
};
