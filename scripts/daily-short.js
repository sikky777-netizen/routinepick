'use strict';
const {selectTopic,buildScript}=require('../shorts-engine.js');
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

const now=process.argv[2]?new Date(process.argv[2]+'T12:00:00+09:00'):new Date();if(!Number.isFinite(now.getTime()))throw Error('invalid date');const r=selectTopic(rotation,now);const draft=buildScript(r.selected,r.date);if(!draft||draft.duration!==12||draft.scenes.length!==4)throw Error('invalid draft');console.log(JSON.stringify(draft,null,2));
