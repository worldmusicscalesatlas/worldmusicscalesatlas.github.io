import {estimatePitch,centsBetween,median,stablePitch,measuredPositions} from './workbench-core.js'
// Offline monophonic analysis. Time windows are explicitly sampled, not an exact transcription.
export const MAX_AUDIO_SECONDS=600,MAX_ANALYSIS_SECONDS=300,MAX_DECODED_BYTES=256*1024*1024
// Convert a user-selected time range to exact sample offsets; never silently truncate.
export function audioRange(length,rate,start,end){
 if(!Number.isSafeInteger(length)||length<1||!Number.isFinite(rate)||rate<8000||rate>192000)throw Error('Invalid decoded recording.')
 const duration=length/rate
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>duration+1e-8||end<=start)throw Error('Choose a start and end within the recording.')
 const first=Math.round(start*rate),last=Math.min(length,Math.round(end*rate)),seconds=(last-first)/rate
 if(seconds<.3||seconds>MAX_ANALYSIS_SECONDS)throw Error('Select between 0.3 seconds and 5 minutes.')
 return {first,last,start:first/rate,end:last/rate,duration:seconds}
}
function* frameIterator(samples,rate,hop){
 if(!Number.isFinite(rate)||rate<8000||rate>192000||samples.length/rate>MAX_ANALYSIS_SECONDS||samples.length/rate<.3)throw Error('Use 0.3 seconds–5 minutes of decoded audio at 8–192 kHz.')
 if(!Number.isFinite(hop)||hop<=0||Math.round(rate*hop)<1)throw Error('Invalid analysis hop.')
 const size=Math.round(rate*.093),stride=Math.round(rate*hop)
 for(let i=0;i+size<=samples.length;i+=stride){
  const p=estimatePitch(samples.subarray(i,i+size),rate)
  yield {frame:{time:(i+size/2)/rate,hz:p?.hz??null,periodicity:p?.periodicity??0},progress:(i+size)/samples.length}
 }
}
export function analyzeFrames(samples,rate,{hop=.1,onProgress=()=>{}}={}){
 const frames=[]
 for(const {frame,progress} of frameIterator(samples,rate,hop)){
  frames.push(frame)
  if(frames.length%10===0)onProgress(progress)
 }
 return frames
}
// Cooperative fallback for browsers that cannot start a module worker.
export async function analyzeFramesAsync(samples,rate,{hop=.1,onProgress=()=>{},isCancelled=()=>false,yieldControl=()=>new Promise(resolve=>setTimeout(resolve,0))}={}){
 const frames=[]
 for(const {frame,progress} of frameIterator(samples,rate,hop)){
  if(isCancelled())return null
  frames.push(frame)
  if(frames.length%3===0){onProgress(progress);await yieldControl();if(isCancelled())return null}
 }
 return isCancelled()?null:frames
}
// A small, original PCM WAV fixture exercises the same decoding path as uploads.
export function exampleAudioWav(){
 const rate=16000,tones=[440,550,660],count=rate*tones.length,buffer=new ArrayBuffer(44+2*count),v=new DataView(buffer)
 const ascii=(offset,str)=>{for(let i=0;i<str.length;i++)v.setUint8(offset+i,str.charCodeAt(i))}
 ascii(0,'RIFF');v.setUint32(4,36+2*count,true);ascii(8,'WAVE');ascii(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ascii(36,'data');v.setUint32(40,2*count,true)
 for(let i=0;i<count;i++){const t=(i%rate)/rate,env=Math.min(1,t/.02,(1-t)/.02),x=.3*env*Math.sin(2*Math.PI*tones[Math.floor(i/rate)]*t);v.setInt16(44+2*i,Math.round(32767*x),true)}
 return buffer
}
export function stableSegments(frames,{minFrames=3,maxSpread=15}={}){
 const out=[];let run=[]
 const finish=()=>{if(run.length>=minFrames){const s=stablePitch(run,{minFrames,maxSpread});if(s)out.push({start:run[0].time,end:run.at(-1).time,hz:s.hz,spread:s.spread,frames:run.length})}run=[]}
 for(const f of frames){
  if(!Number.isFinite(f.hz)||f.hz<=0||f.periodicity<.88){finish();continue}
  const next=[...run,f],values=next.map(r=>r.hz),spread=centsBetween(Math.max(...values),Math.min(...values))
  if(spread>maxSpread)finish()
  run.push(f)
 }
 finish();return out
}
// Complete-span grouping avoids transitive chaining; no octave folding here.
export function pitchClusters(segments,tolerance=15){
 if(!Number.isFinite(tolerance)||tolerance<1||tolerance>50)throw Error('Cluster width must be 1–50 cents')
 const groups=[]
 for(const s of [...segments].sort((a,b)=>a.hz-b.hz)){
  let g=groups.at(-1);if(!g||centsBetween(s.hz,g[0].hz)>tolerance){g=[];groups.push(g)}g.push(s)
 }
 return groups.map(g=>({hz:median(g.map(s=>s.hz)),segments:g.length,frames:g.reduce((a,s)=>a+s.frames,0),spread:centsBetween(g.at(-1).hz,g[0].hz)}))
}
export function audioModel(hz,options){return measuredPositions(hz,options)}
