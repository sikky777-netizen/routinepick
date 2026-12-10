'use strict';
window.RoutineVideo=(()=>{
const types={paper:'roll',wipes:'pack',kitchen:'bottle',pet:'pack',litter:'bag',beauty:'bottle',laundry:'bottle',trash:'bag',gloves:'glove',dehumid:'box',lint:'roll',sponge:'sponge',wrap:'roll',filter:'mesh',toothpaste:'tube',soap:'bottle',tissue:'box',petbags:'roll',baby:'pack',drywipes:'pack',bodywash:'bottle',lotion:'bottle',handcream:'tube',sunscreen:'tube'};
const names={paper:'화장지',wipes:'물티슈',kitchen:'주방세제',pet:'배변패드',litter:'고양이 모래',beauty:'샴푸',laundry:'세탁세제',trash:'쓰레기봉투',gloves:'고무장갑',dehumid:'제습제',lint:'돌돌이 리필',sponge:'수세미',wrap:'주방 랩',filter:'배수구 거름망',toothpaste:'치약',soap:'핸드워시',tissue:'각티슈',petbags:'배변봉투',baby:'기저귀',drywipes:'건티슈',bodywash:'바디워시',lotion:'바디로션',handcream:'핸드크림',sunscreen:'선크림'};
const W=720,H=1280,green='#315d47',ink='#17251d',cream='#f8f6ed',lime='#ddf3b1';
function rounded(c,x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill()}
function txt(c,t,x,y,size,color,weight=700){c.fillStyle=color;c.font=weight+' '+size+'px "Noto Sans KR","Malgun Gothic",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y)}
function lines(c,t,y,size,color,max=600,gap=1.35){c.font='700 '+size+'px "Noto Sans KR","Malgun Gothic",sans-serif';let out=[];for(const p of String(t).split('\n')){let line='';for(const word of p.split(' ')){const next=line?line+' '+word:word;if(c.measureText(next).width<=max){line=next;continue}if(line)out.push(line);line='';for(const ch of word){if(c.measureText(line+ch).width>max&&line){out.push(line);line=ch}else line+=ch}}if(line)out.push(line)}out.forEach((v,i)=>txt(c,v,360,y+i*size*gap,size,color));return out.length}
function art(c,type,x,y,scale){c.save();c.translate(x,y);c.scale(scale,scale);c.fillStyle='#d4ddc9';c.beginPath();c.ellipse(0,112,104,17,0,0,Math.PI*2);c.fill();const a='#73a789',b='#d3e6c9',d='#315d47';
if(type==='bottle'){rounded(c,-60,-62,120,172,24,a);rounded(c,-29,-102,58,44,8,d);rounded(c,-30,-122,60,22,5,d);rounded(c,-42,-12,84,65,10,cream);txt(c,'DAILY',0,19,19,d)}
else if(type==='roll'){rounded(c,-92,-75,184,150,35,b);c.fillStyle=cream;c.beginPath();c.ellipse(58,0,55,75,0,0,Math.PI*2);c.fill();c.fillStyle=d;c.beginPath();c.ellipse(58,0,17,26,0,0,Math.PI*2);c.fill()}
else if(type==='tube'){rounded(c,-46,-90,92,170,15,a);rounded(c,-48,65,96,28,5,d);rounded(c,-30,-25,60,62,8,cream);txt(c,'CARE',0,5,15,d)}
else if(type==='sponge'){rounded(c,-94,-36,188,92,20,'#eacb72');rounded(c,-94,-45,188,27,10,d);for(let i=0;i<5;i++)for(let j=0;j<3;j++){c.fillStyle='#c5a654';c.beginPath();c.arc(-65+i*31,-4+j*22,3,0,7);c.fill()}}
else if(type==='mesh'){rounded(c,-85,-72,170,145,24,b);c.strokeStyle=d;c.lineWidth=3;for(let i=-60;i<=60;i+=20){c.beginPath();c.moveTo(i,-58);c.lineTo(i,58);c.stroke();c.beginPath();c.moveTo(-67,i);c.lineTo(67,i);c.stroke()}}
else if(type==='glove'){rounded(c,-55,-20,110,120,22,a);for(let i=0;i<4;i++)rounded(c,-55+i*29,-91+(i===0?22:0),25,96,12,a);c.save();c.translate(-53,25);c.rotate(-.65);rounded(c,-25,-43,27,88,12,a);c.restore();rounded(c,-58,62,116,32,9,d)}
else if(type==='bag'){rounded(c,-75,-94,150,195,19,a);rounded(c,-72,-96,144,23,8,d);rounded(c,-49,-25,98,60,10,cream);txt(c,'DAILY',0,5,19,d)}
else{rounded(c,-102,-63,204,126,18,a);rounded(c,-75,-37,150,72,12,b);txt(c,type==='box'?'DAILY':'CARE',0,0,22,d)}c.restore()}
function fitBlock(c,text,cy,width,height,color,start=54,min=30,maxLines=4){
 for(let size=start;size>=min;size-=2){c.font='700 '+size+'px "Noto Sans KR","Malgun Gothic",sans-serif';const out=[];for(const p of String(text).split('\n')){let line='';for(const word of p.split(/\s+/)){const candidate=(line+' '+word).trim();if(c.measureText(candidate).width<=width){line=candidate;continue}if(line)out.push(line);line='';for(const ch of word){if(line&&c.measureText(line+ch).width>width){out.push(line);line=''}line+=ch}}if(line)out.push(line)}if(out.length&&out.length<=maxLines&&out.length*size*1.35<=height){out.forEach((v,i)=>txt(c,v,340,cy+(i-(out.length-1)/2)*size*1.35,size,color));return true}}throw Error('자막이 안전 영역을 초과했습니다.');
}
const palettes={clean:['#315d47','#f8f6ed','#ddf3b1','#e6ebdc','#244533'],kitchen:['#75502c','#fff7eb','#ffe0a2','#f3e5ce','#55371d'],bath:['#24576c','#f1f8fa','#bdeaf5','#dcecf0','#193e50'],pet:['#695244','#fbf5ee','#f5d9b5','#eee1d4','#4e392e'],baby:['#6f506b','#fbf3f8','#f4d6ed','#f0dfec','#50394d'],beauty:['#654c78','#f8f3fc','#e8d9ff','#ebe0f3','#493557']};
const group=k=>['laundry','trash','gloves','dehumid','lint'].includes(k)?'clean':['kitchen','sponge','wrap','filter'].includes(k)?'kitchen':['paper','toothpaste','soap','tissue'].includes(k)?'bath':['pet','litter','petbags'].includes(k)?'pet':['wipes','baby','drywipes'].includes(k)?'baby':'beauty';
function render(canvas,d,t){if(!canvas.width)canvas.width=W;if(!canvas.height)canvas.height=H;const c=canvas.getContext('2d');if(!c)throw Error('Canvas를 사용할 수 없습니다.');c.save();try{c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);const duration=d.scenes[3].end,i=t>=d.scenes[3].start?3:t>=d.scenes[2].start?2:t>=d.scenes[1].start?1:0,scene=d.scenes[i],dark=i>=2,[theme,bg,highlight,panel,deep]=palettes[group(d.key)],fg=dark?bg:ink,accent=dark?highlight:theme;c.fillStyle=dark?theme:bg;c.fillRect(0,0,W,H);
 txt(c,'routinepick.',155,124,34,fg,800);txt(c,'0'+(i+1)+' / 04',570,124,22,accent);
 rounded(c,58,166,564,11,5,dark?deep:panel);rounded(c,58,166,Math.max(4,564*Math.min(1,(t+.1)/duration)),11,5,accent);rounded(c,58,205,564,65,20,dark?deep:panel);fitBlock(c,names[d.key]||'생활용품',237,520,50,accent,32,24,1);
 if(i===0){fitBlock(c,scene.caption,415,550,240,fg,60,38,3);art(c,types[d.key],340,730+8*Math.sin(t*2.2),1.2);fitBlock(c,'구매 전에 꼭 확인하세요',905,540,70,accent,28,24,2)}
 else if(i===1||i===2){rounded(c,58,325,564,450,28,dark?deep:panel);txt(c,i===1?'비교 기준':'핵심 체크',340,380,27,accent);fitBlock(c,scene.caption,555,490,280,dark?accent:fg,54,32,4);fitBlock(c,'같은 조건에서 비교하세요',867,535,90,fg,30,24,2)}
 else{fitBlock(c,'상품 비교는',410,550,110,highlight,52,38,2);rounded(c,58,500,564,165,30,highlight);fitBlock(c,'루틴픽에서',570,520,100,ink,57,38,2);fitBlock(c,'routinepick.com',752,540,100,bg,44,30,1);fitBlock(c,'영상 관련 상품의 단가를 확인하세요',865,535,100,bg,29,24,2)}
 rounded(c,58,962,564,92,16,dark?deep:panel);fitBlock(c,d.disclosure,1008,520,78,fg,22,17,2);
 const sceneProgress=Math.max(0,Math.min(1,(t-scene.start)/(scene.end-scene.start)));rounded(c,58,940,564,5,2,dark?deep:panel);rounded(c,58,940,Math.max(4,564*sceneProgress),5,2,accent);
 }finally{c.restore()}}
function supported(){return typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function'}
function chooseMime(audio=false){const types=audio?['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4;codecs=avc1.42001f,mp4a.40.2']:['video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];return types.find(x=>MediaRecorder.isTypeSupported(x))||''}
function audioPeak(buffer){let peak=0;for(let c=0;c<buffer.numberOfChannels;c++){const a=buffer.getChannelData(c);for(let i=0;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]))}return peak}
async function verifyAudio(blob,expectedDuration){const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!C)throw Error('저장 파일 음성 검사 미지원 브라우저입니다. Chrome에서 다시 시도하세요.');let decoded;try{decoded=await new C(1,1,48000).decodeAudioData(await blob.arrayBuffer())}catch{throw Error('녹화 파일의 오디오 트랙을 읽을 수 없습니다. Chrome에서 다시 시도하세요.')}if(Math.abs(decoded.duration-expectedDuration)>1.2||audioPeak(decoded)<.001)throw Error('녹화 파일에서 정상 음성이 확인되지 않았습니다. 무음 영상 저장을 차단했습니다.');return true}
async function record(canvas,d,{onProgress=()=>{},signal,audioBuffer=null}={}){
 if(!supported())throw Error('이 브라우저는 영상 녹화를 지원하지 않습니다. Chrome에서 시도해 주세요.');
 if(document.hidden||signal?.aborted)throw Error('화면 상태 또는 생성 취소를 확인하세요.');
 const duration=d.scenes[3].end;if(!Number.isFinite(duration)||duration<=0||duration>30)throw Error('영상 길이 오류');const mimeType=chooseMime(!!audioBuffer);if(!mimeType)throw Error('지원되는 영상·음성 형식이 없습니다.');
 let audio=null,source=null,stream=null,rec=null,destination=null;
 const release=()=>{try{source?.stop()}catch{}stream?.getTracks().forEach(t=>t.stop());destination?.stream.getTracks().forEach(t=>t.stop());if(audio&&audio.state!=='closed')audio.close().catch(()=>{})};
 try{
 if(audioBuffer){if(Math.abs(audioBuffer.duration-duration)>.002)throw Error('영상과 음성 트랙 길이가 다릅니다.');if(audioPeak(audioBuffer)<.001)throw Error('합성 음성 트랙이 무음입니다. 장면별 MP3를 확인하세요.');const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('오디오 녹화 미지원');audio=new C();await audio.resume();if(audio.state!=='running')throw Error('오디오 재생 권한이 필요합니다.');destination=audio.createMediaStreamDestination();destination.channelCount=1;source=audio.createBufferSource();source.buffer=audioBuffer;source.connect(destination)}
 await document.fonts?.ready;if(document.hidden||signal?.aborted)throw Error('생성이 중단되었습니다.');
 render(canvas,d,0);stream=canvas.captureStream(30);if(destination){const tracks=destination.stream.getAudioTracks();if(tracks.length!==1||tracks[0].readyState!=='live')throw Error('녹화용 오디오 트랙을 만들 수 없습니다.');tracks[0].enabled=true;stream.addTrack(tracks[0]);if(stream.getAudioTracks().length!==1)throw Error('오디오 트랙 연결 실패');}
 rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2500000,...(audioBuffer?{audioBitsPerSecond:96000}:{})});
 }catch(e){release();throw e}
 const chunks=[];
 return new Promise((resolve,reject)=>{let raf=0,start=0,audioStart=0,ended=false,reason='',timer;
 function cleanup(){cancelAnimationFrame(raf);clearTimeout(timer);signal?.removeEventListener('abort',cancel);document.removeEventListener('visibilitychange',hidden);release()}
 function finish(msg=''){if(ended)return;ended=true;reason=msg;cancelAnimationFrame(raf);if(rec.state!=='inactive')rec.stop();else{cleanup();reject(Error(msg||'녹화가 시작되지 않았습니다.'))}}
 function cancel(){finish('영상 생성을 취소했습니다.')}function hidden(){if(document.hidden)finish('화면이 백그라운드로 전환되어 생성을 중단했습니다.')}
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 rec.onerror=()=>finish('영상 인코딩에 실패했습니다.');
 rec.onstop=async()=>{cleanup();if(reason||!chunks.length){reject(Error(reason||'빈 영상 파일'));return}const type=rec.mimeType||mimeType,blob=new Blob(chunks,{type});try{if(audioBuffer)await verifyAudio(blob,duration);resolve({blob,extension:type.includes('mp4')?'mp4':'webm',duration,audio:!!audioBuffer,audioVerified:!!audioBuffer})}catch(e){reject(e)}};
 function frame(now){if(ended)return;try{const t=audio?Math.max(0,audio.currentTime-audioStart):(now-start)/1000;if(t>=duration){finish();return}render(canvas,d,t);onProgress(t/duration);raf=requestAnimationFrame(frame)}catch(e){finish(e.message||'장면 렌더링 실패')}}
 signal?.addEventListener('abort',cancel,{once:true});document.addEventListener('visibilitychange',hidden);
 try{rec.start();start=performance.now();if(source){audioStart=audio.currentTime+.12;source.start(audioStart)}raf=requestAnimationFrame(frame);timer=setTimeout(()=>finish('녹화 시간이 초과되었습니다.'),(duration+5)*1000)}catch(e){cleanup();reject(e)}
 })
}
return {render,record,supported};})();
