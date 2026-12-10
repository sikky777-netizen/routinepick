'use strict';
const assert=require('node:assert/strict');
const {weeklyPlan,dailyPlan,interestPlan}=require('../weekly-plan');
const {groups,weeklyKeyword}=require('../lib/weekly-public');
const {choose}=require('./daily-short');
const history=require('../generated/shorts-history.json');
const keys=groups.flatMap(g=>g.keys);
let last=null,seen=new Set();
for(let i=0;i<104;i++){const d=new Date(Date.UTC(2026,0,5+i*7,3)),w=weeklyPlan(groups,d);assert.equal(w.picks.length,6);assert.equal(new Set(w.picks).size,6);for(const [j,k] of w.picks.entries()){assert.ok(groups[j].keys.includes(k));if(last)assert.notEqual(k,last.picks[j]);seen.add(k)}for(const k of keys)assert.equal(!!weeklyKeyword(k,d),w.picks.includes(k));assert.deepEqual(dailyPlan(groups,d).picks,w.picks);assert.deepEqual(weeklyPlan(groups,new Date(d.getTime()+6*86400000)).picks,w.picks);last=w}
assert.equal(seen.size,24);
const before=new Date('2026-12-06T14:59:59Z'),after=new Date('2026-12-06T15:00:00Z');assert.notEqual(weeklyPlan(groups,before).week,weeklyPlan(groups,after).week);
const date=new Date('2026-12-10T03:00:00Z'),w=weeklyPlan(groups,date),k=w.picks[0],data={days:7,end:'2026-12-10',series:[{date:'2026-12-08'},{date:'2026-12-09'},{date:'2026-12-10'}],cappedDays:[],categories:{[k]:{compare_click:40}}};
assert.equal(interestPlan(groups,date,null).mode,'seasonal-only');const p=interestPlan(groups,date,data);assert.equal(p.mode,'interest-assisted');assert.equal(p.boosts[k],8);assert.equal(p.rows.length,6);assert.ok(p.rows.every(x=>x.boost>=0&&x.boost<=8));
for(const bad of [{...data,cappedDays:['2026-12-09']},{...data,series:[]},{...data,end:'2026-12-01'},{...data,categories:{[k]:{compare_click:4}}},{...data,categories:{[k]:{compare_click:-1}}}])assert.equal(interestPlan(groups,date,bad).mode,'seasonal-only');
const draft=choose(new Date('2026-12-11T03:00:00Z'),history,{mode:'seasonal-only',scores:{},interestReport:data});if(!draft.skip){assert.ok(w.picks.includes(draft.key));assert.equal(draft.planningMode,'interest-assisted');assert.ok(!history.entries.some(e=>e.contentId===draft.contentId||e.fingerprint===draft.fingerprint));}
assert.ok(choose(date,history).skip);
console.log(JSON.stringify({weeklyWeeks:104,coverage:seen.size,consecutiveRepeat:0,kstBoundary:true,publicAllowlist:true,interestBounds:true,interestFallback:true,shortsHistory:true,source:'synthetic'}));
