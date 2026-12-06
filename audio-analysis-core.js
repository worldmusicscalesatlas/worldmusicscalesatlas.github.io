import {estimatePitch,centsBetween,median,stablePitch,measuredPositions} from './workbench-core.js'
// Offline monophonic analysis. Time windows are explicitly sampled, not an exact transcription.
export function analyzeFrames(samples,rate,{hop=.1,onProgress=()=>{}}={}){
 if(!Number.isFinite(rate)||rate<8000||rate>192000||samples.length/rate>60.01||samples.length/rate<.3)throw Error('Use 0.3–60 seconds of decoded audio.')
 const size=Math.round(rate*.093),stride=Math.round(rate*hop),frames=[]
 for(let i=0;i+size<=samples.length;i+=stride){
  const p=estimatePitch(samples.subarray(i,i+size),rate)
  frames.push({time:(i+size/2)/rate,hz:p?.hz??null,periodicity:p?.periodicity??0})
  if(frames.length%10===0)onProgress((i+size)/samples.length)
 }
 return frames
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
