(function(root){
'use strict';
const skip=new URLSearchParams(location.search).get('comparison-preview')==='1';
let enabled=false,allowed=false,sent=0,queue=[],seen=new Set(),started=false,timer=null;
const preference=()=>{try{return localStorage.getItem('routinepick-analytics-optout')!=='1'}catch{return false}};
const permitted=()=>!skip&&navigator.globalPrivacyControl!==true&&navigator.doNotTrack!=='1'&&preference();
function track(event,key='',source='home',shortId=''){
 if(!allowed||!permitted())return;
 const row={event,key,source,shortId},id=JSON.stringify(row);
 if(seen.has(id)||seen.size>=24||sent>=3)return;seen.add(id);queue.push(row);
 if(event==='affiliate_click')flush();else if(!timer)timer=setTimeout(flush,20000);
}
function flush(){
 if(timer){clearTimeout(timer);timer=null}
 if(!enabled||!permitted()||!queue.length||sent>=3)return;
 const events=queue.splice(0,24);sent++;
 fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'collect',events}),keepalive:true,cache:'no-store'}).catch(()=>{});
}
async function init(key='',source='home'){
 if(started)return;started=true;allowed=permitted();if(!allowed)return;
 track('page_view',key,source);
 try{const r=await fetch('/api/analytics',{cache:'no-store'}),d=await r.json();enabled=r.ok&&d.enabled===true;if(!enabled){queue=[];allowed=false;if(timer){clearTimeout(timer);timer=null}}else if(document.visibilityState==='hidden')flush()}catch{queue=[];allowed=false}
}
function setOptOut(value){try{localStorage.setItem('routinepick-analytics-optout',value?'1':'0')}catch{}if(value){allowed=false;queue=[];if(timer){clearTimeout(timer);timer=null}}}
window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
root.RoutineAnalytics={track,init,flush,setOptOut,optedOut:()=>!permitted()};
})(window);