'use strict';
const {selectTopic,buildScript,availableVariants}=require('../shorts-engine.js');
const weekly=require('../weekly-plan');
const {seasonalScore,trendScore,fetchTrends}=require('./shorts-trends.js');
const groups=[{"id":"clean","label":"세탁·청소","icon":"🧹","keys":["laundry","trash","gloves","dehumid","lint"]},{"id":"kitchen","label":"주방·생활","icon":"🍽","keys":["kitchen","sponge","wrap","filter"]},{"id":"bath","label":"욕실·위생","icon":"🛁","keys":["paper","toothpaste","soap","tissue"]},{"id":"pet","label":"반려동물","icon":"🐾","keys":["pet","litter","petbags"]},{"id":"baby","label":"육아용품","icon":"🍼","keys":["wipes","baby","drywipes"]},{"id":"beauty","label":"뷰티·케어","icon":"🧴","keys":["beauty","bodywash","lotion","handcream","sunscreen"]}];
const seasonal={"spring":{"clean":["gloves","lint"],"beauty":["sunscreen"]},"summer":{"clean":["dehumid"],"beauty":["sunscreen","bodywash"]},"autumn":{"clean":["laundry","lint"],"beauty":["lotion"]},"winter":{"clean":["laundry","gloves"],"beauty":["handcream","lotion"]}};
function rotation(date=new Date()){return weekly.dailyPlan(groups,date)}

const fs=require('node:fs'),crypto=require('node:crypto');
const ledgerPath=process.env.SHORTS_HISTORY||'generated/shorts-history.json';
function normalized(v){return String(v).normalize('NFKC').replace(/\d+(?:[.,]\d+)*/g,'#').replace(/[\p{P}\p{Z}\s]/gu,'').toLowerCase()}
function fingerprint(d){return crypto.createHash('sha256').update(d.scenes.slice(1,3).map(s=>normalized(s.caption)+'|'+normalized(s.voice)).join('\n')).digest('hex')}
function history(){const h=JSON.parse(fs.readFileSync(ledgerPath,'utf8'));if(h.version!==1||!Array.isArray(h.entries)||!Array.isArray(h.reservedIds))throw Error('invalid history; fail closed');for(const e of h.entries)if(!e.date||!e.contentId||!e.fingerprint)throw Error('invalid history entry');return h}
function choose(now,h,trend={mode:'seasonal-only',scores:{}}){const r=selectTopic(rotation,now);if(h.entries.some(e=>e.date===r.date))return {skip:true,reason:'already generated today',date:r.date};const used=new Set([...h.reservedIds,...h.entries.map(e=>e.contentId)]),hashes=new Set(h.entries.map(e=>e.fingerprint));for(const id of h.reservedIds){const m=id.match(/^([a-z]+)-v(\d+)$/);if(m){const d=buildScript({key:m[1],variant:Number(m[2])},r.date);if(d)hashes.add(fingerprint(d))}}
const recent=new Set(h.entries.slice(-7).map(e=>e.key)),season=rotation(now).season,options=[],priority=weekly.interestPlan(groups,now,trend.interestReport||null);
for(const t of r.candidates){for(const variant of availableVariants(t.key)){const d=buildScript({key:t.key,variant},r.date);if(!d)continue;const fp=fingerprint(d);if(used.has(d.contentId)||hashes.has(fp))continue;const relevance=seasonalScore(d,season);if(relevance<0)continue;const growth=Number(trend.scores?.[t.key]||0);options.push({...d,fingerprint:fp,rankScore:t.score+relevance+Math.min(8,Math.round((priority.rows.find(x=>x.key===t.key)?.base||0)/3))+(priority.boosts[t.key]||0)-(recent.has(t.key)?25:0)+(Number.isFinite(growth)?Math.max(-10,Math.min(10,growth)):0),planningMode:priority.mode==='interest-assisted'?'interest-assisted':(trend.mode||'seasonal-only')})}}
options.sort((a,b)=>b.rankScore-a.rankScore||a.variant-b.variant||a.key.localeCompare(b.key));
if(options.length)return options[0];
return {skip:true,reason:'no unused approved angle in today candidates',date:r.date}}
async function main(){const [mode='select',arg]=process.argv.slice(2),h=history();if(mode==='select'){const now=arg?new Date(arg+'T12:00:00+09:00'):new Date();if(!Number.isFinite(now.getTime()))throw Error('invalid date');const rt=rotation(now);const trend=h.entries.some(e=>e.date===rt.date)?{mode:'seasonal-only',scores:{}}:await fetchTrends(rt.picks,rt.day);console.log(JSON.stringify(choose(now,h,trend),null,2))}
else if(mode==='recover'){
 const selected=JSON.parse(fs.readFileSync(arg,'utf8'));
 const e=h.entries.find(e=>e.date===selected.date);
 const live=JSON.parse(fs.readFileSync('generated/latest-short.json','utf8'));
 if(!selected.skip||!e||(live.audio===true&&live.date===e.date&&live.contentId===e.contentId)){console.log(JSON.stringify(selected));return;}
 const m=/^([a-z]+)-v(\d+)$/.exec(e.contentId);
 const d=m&&buildScript({key:m[1],variant:Number(m[2])},e.date);
 if(!d||fingerprint(d)!==e.fingerprint)throw Error('existing draft does not match recorded fingerprint');
 console.log(JSON.stringify({...d,fingerprint:e.fingerprint,recovered:true}));
}
else if(mode==='record'){const d=JSON.parse(fs.readFileSync(arg,'utf8'));if(d.skip||!d.contentId||d.fingerprint!==fingerprint(d)||h.entries.some(e=>e.date===d.date||e.contentId===d.contentId||e.fingerprint===d.fingerprint)||h.reservedIds.includes(d.contentId))throw Error('duplicate or invalid draft');const expected=buildScript({key:d.key,variant:d.variant},d.date);if(!expected||expected.contentId!==d.contentId||fingerprint(expected)!==d.fingerprint)throw Error('draft mismatch');h.entries.push({date:d.date,key:d.key,contentId:d.contentId,fingerprint:d.fingerprint,title:d.title,angle:d.angle||null,planningMode:d.planningMode||'seasonal-only',runId:process.env.GITHUB_RUN_ID||null,status:'rendered-not-published'});fs.writeFileSync(ledgerPath,JSON.stringify(h,null,2)+'\n')}
else if(mode==='test'){if(trendScore({data:Array.from({length:14},(_,i)=>({ratio:i<7?20:30}))})!==10||trendScore({data:[]})!==null||seasonalScore({key:'handcream',angle:'겨울외출'},'겨울')<=seasonalScore({key:'handcream',angle:'겨울외출'},'여름'))throw Error('trend or season test failed');const sim=JSON.parse(JSON.stringify(h));let made=0,skipped=0;for(let i=0;i<366;i++){const d=choose(new Date(Date.UTC(2026,0,1+i,3)),sim);if(d.skip){skipped++;continue}if(sim.entries.some(e=>e.contentId===d.contentId||e.fingerprint===d.fingerprint||e.date===d.date))throw Error('duplicate');sim.entries.push({date:d.date,contentId:d.contentId,fingerprint:d.fingerprint});if(!choose(new Date(Date.UTC(2026,0,1+i,3)),sim).skip)throw Error('same day repeated');made++}console.log(JSON.stringify({made,skipped,days:366,duplicates:0,availableConcepts:groups.flatMap(g=>g.keys).reduce((n,k)=>n+availableVariants(k).length,0)}))}else throw Error('unknown mode')}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={choose,fingerprint,rotation};
