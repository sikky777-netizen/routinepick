'use strict';
const {selectTopic,buildScript,availableVariants}=require('../shorts-engine.js');
const groups=[{"id":"clean","label":"세탁·청소","icon":"🧹","keys":["laundry","trash","gloves","dehumid","lint"]},{"id":"kitchen","label":"주방·생활","icon":"🍽","keys":["kitchen","sponge","wrap","filter"]},{"id":"bath","label":"욕실·위생","icon":"🛁","keys":["paper","toothpaste","soap","tissue"]},{"id":"pet","label":"반려동물","icon":"🐾","keys":["pet","litter","petbags"]},{"id":"baby","label":"육아용품","icon":"🍼","keys":["wipes","baby","drywipes"]},{"id":"beauty","label":"뷰티·케어","icon":"🧴","keys":["beauty","bodywash","lotion","handcream","sunscreen"]}];
const seasonal={"spring":{"clean":["gloves","lint"],"beauty":["sunscreen"]},"summer":{"clean":["dehumid"],"beauty":["sunscreen","bodywash"]},"autumn":{"clean":["laundry","lint"],"beauty":["lotion"]},"winter":{"clean":["laundry","gloves"],"beauty":["handcream","lotion"]}};
function rotation(date=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
 const day=Math.floor(Date.UTC(parts.year,parts.month-1,parts.day)/86400000),month=parts.month;
 const season=month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter';
 const names={spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'};
 const picks=groups.map((g,i)=>{const priority=seasonal[season]?.[g.id]||[];const normal=g.keys.filter(k=>!priority.includes(k));const ordered=priority.length?[...priority,...normal,...priority]:g.keys;return ordered[(day+i*3)%ordered.length]});
 return {day,date:parts.year+'. '+month+'. '+parts.day,season:names[season],picks};
}

const fs=require('node:fs'),crypto=require('node:crypto');
const ledgerPath=process.env.SHORTS_HISTORY||'generated/shorts-history.json';
function normalized(v){return String(v).normalize('NFKC').replace(/\d+(?:[.,]\d+)*/g,'#').replace(/[\p{P}\p{Z}\s]/gu,'').toLowerCase()}
function fingerprint(d){return crypto.createHash('sha256').update(d.scenes.slice(1,3).map(s=>normalized(s.caption)+'|'+normalized(s.voice)).join('\n')).digest('hex')}
function history(){const h=JSON.parse(fs.readFileSync(ledgerPath,'utf8'));if(h.version!==1||!Array.isArray(h.entries)||!Array.isArray(h.reservedIds))throw Error('invalid history; fail closed');for(const e of h.entries)if(!e.date||!e.contentId||!e.fingerprint)throw Error('invalid history entry');return h}
function choose(now,h){const r=selectTopic(rotation,now);if(h.entries.some(e=>e.date===r.date))return {skip:true,reason:'already generated today',date:r.date};const used=new Set([...h.reservedIds,...h.entries.map(e=>e.contentId)]),hashes=new Set(h.entries.map(e=>e.fingerprint));for(const id of h.reservedIds){const m=id.match(/^([a-z]+)-v(\d+)$/);if(m){const d=buildScript({key:m[1],variant:Number(m[2])},r.date);if(d)hashes.add(fingerprint(d))}}
const recent=new Set(h.entries.slice(-7).map(e=>e.key));const candidates=r.candidates.slice().sort((a,b)=>Number(recent.has(a.key))-Number(recent.has(b.key)));
for(const t of candidates){for(const variant of availableVariants(t.key)){const d=buildScript({key:t.key,variant},r.date);if(!d)continue;const fp=fingerprint(d);if(!used.has(d.contentId)&&!hashes.has(fp))return {...d,fingerprint:fp}}}
return {skip:true,reason:'no unused approved angle in today candidates',date:r.date}}
if(require.main===module){const [mode='select',arg]=process.argv.slice(2),h=history();if(mode==='select'){const now=arg?new Date(arg+'T12:00:00+09:00'):new Date();if(!Number.isFinite(now.getTime()))throw Error('invalid date');console.log(JSON.stringify(choose(now,h),null,2))}
else if(mode==='record'){const d=JSON.parse(fs.readFileSync(arg,'utf8'));if(d.skip||!d.contentId||d.fingerprint!==fingerprint(d)||h.entries.some(e=>e.date===d.date||e.contentId===d.contentId||e.fingerprint===d.fingerprint)||h.reservedIds.includes(d.contentId))throw Error('duplicate or invalid draft');const expected=buildScript({key:d.key,variant:d.variant},d.date);if(!expected||expected.contentId!==d.contentId||fingerprint(expected)!==d.fingerprint)throw Error('draft mismatch');h.entries.push({date:d.date,key:d.key,contentId:d.contentId,fingerprint:d.fingerprint,title:d.title,angle:d.angle||null,runId:process.env.GITHUB_RUN_ID||null,status:'rendered-not-published'});fs.writeFileSync(ledgerPath,JSON.stringify(h,null,2)+'\n')}
else if(mode==='test'){const sim=JSON.parse(JSON.stringify(h));let made=0,skipped=0;for(let i=0;i<366;i++){const d=choose(new Date(Date.UTC(2026,0,1+i,3)),sim);if(d.skip){skipped++;continue}if(sim.entries.some(e=>e.contentId===d.contentId||e.fingerprint===d.fingerprint||e.date===d.date))throw Error('duplicate');sim.entries.push({date:d.date,contentId:d.contentId,fingerprint:d.fingerprint});if(!choose(new Date(Date.UTC(2026,0,1+i,3)),sim).skip)throw Error('same day repeated');made++}console.log(JSON.stringify({made,skipped,days:366,duplicates:0,availableConcepts:groups.flatMap(g=>g.keys).reduce((n,k)=>n+availableVariants(k).length,0)}))}else throw Error('unknown mode')}
module.exports={choose,fingerprint,rotation};
