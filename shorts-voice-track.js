'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RoutineVoiceTrack=factory()})(typeof globalThis==='object'?globalThis:this,function(){
 const windows=[[0,2],[2,5],[5,10],[10,12]],sampleRate=48000,pad=.08;
 function layout(durations){if(!Array.isArray(durations)||durations.length!==4)throw Error('4개 장면 음성이 필요합니다.');
 return windows.map(([start,end],i)=>{const duration=durations[i];if(!Number.isFinite(duration)||duration<=0||duration>end-start-pad*2+1e-6)throw Error((i+1)+'장면 음성 길이 초과 또는 오류 · '+(end-start-pad*2).toFixed(2)+'초 이내 필요');return {index:i,start:start+pad,end:start+pad+duration,duration}})}
 async function decode(blob){if(!blob||!Number.isSafeInteger(blob.size)||blob.size<44||blob.size>3*1024*1024||!/^audio\/(mpeg|mp3|wav|x-wav|wave|ogg|mp4|aac|webm)$/.test(blob.type))throw Error('3MB 이하 MP3/WAV 등 음성 파일을 선택하세요.');
 const C=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;if(!C)throw Error('이 브라우저는 오디오 처리를 지원하지 않습니다.');
 const c=new C(1,1,sampleRate);const buffer=await c.decodeAudioData(await blob.arrayBuffer());if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>12)throw Error('음성 길이를 확인하세요.');return buffer}
 async function assemble(buffers){const plan=layout(buffers.map(x=>x?.duration));const C=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;if(!C)throw Error('오디오 처리를 지원하지 않습니다.');
 const c=new C(1,12*sampleRate,sampleRate);
 for(const p of plan){const source=c.createBufferSource(),gain=c.createGain();source.buffer=buffers[p.index];const fade=Math.min(.015,p.duration/4);gain.gain.setValueAtTime(0,p.start);gain.gain.linearRampToValueAtTime(.85,p.start+fade);gain.gain.setValueAtTime(.85,p.end-fade);gain.gain.linearRampToValueAtTime(0,p.end);source.connect(gain);gain.connect(c.destination);source.start(p.start)}
 return c.startRendering();
 }
 return {layout,decode,assemble,windows,pad};
});
