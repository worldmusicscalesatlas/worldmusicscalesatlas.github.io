// User-created pitch models never become public catalog entries.
export function customModel(values,{octave=true,name='My scale'}={}){
 if(!Array.isArray(values)||values.length<2||values.length>(octave?12:24)||values.some(v=>!Number.isFinite(v)))throw Error('Enter 2–'+(octave?12:24)+' finite pitch positions.')
 if(values[0]!==0)throw Error('The first position must be 0 cents.')
 if(values.some((v,i)=>i>0&&v-values[i-1]<.1-1e-8))throw Error('Pitch positions must increase by at least 0.1 cent.')
 if(octave&&values.at(-1)>1199.9)throw Error('For an octave scale, enter positions below 1200 cents; closure is added automatically.')
 if(!octave&&values.at(-1)>6000)throw Error('Open spans are limited to 6000 cents.')
 const p=octave?[...values,1200]:values
 return {id:'custom-local',name:String(name).trim().slice(0,80)||'My scale',circle_ready:octave,reference_pitch_only:true,notes_count:values.length,intervals_cents:p.slice(1).map((v,i)=>v-p[i]),category:'User-defined pitch model',tuning_model:'User input (not a catalog source)'}
}
export function parsePositions(text){
 const s=String(text).trim()
 if(!s)return []
 const tokens=s.split(/[\s,;]+/)
 if(tokens.some(t=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)))throw Error('Use numbers separated by spaces, commas or newlines.')
 return tokens.map(Number)
}
export const centsBetween=(hz,reference)=>1200*Math.log2(hz/reference)
export const median=values=>{const sorted=[...values].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2}
// Keep raw frequencies. Octave folding and deduplication are explicit user choices.
export function measuredPositions(readings,{octave=false,referenceIndex=0,tolerance=8}={}){
 if(!Array.isArray(readings)||readings.length<2||readings.length>48||readings.some(v=>!Number.isFinite(v)||v<=0))throw Error('Capture at least two valid frequencies.')
 if(!Number.isFinite(tolerance)||tolerance<0||tolerance>25)throw Error('Invalid merge tolerance.')
 const ref=octave?readings[referenceIndex]:Math.min(...readings)
 if(!Number.isFinite(ref))throw Error('Choose a reference frequency.')
 const positions=readings.map(hz=>centsBetween(hz,ref)).map(c=>octave?((c%1200)+1200)%1200:c)
 const normalized=positions.map(c=>octave&&(c<=tolerance||1200-c<=tolerance)?0:c).sort((a,b)=>a-b)
 const out=[]
 for(const c of normalized){if(!out.length||c-out.at(-1)>Math.max(.1,tolerance))out.push(c)}
 // A stated 0.1-cent output resolution is not an accuracy claim.
 const values=out.map(c=>Math.round(c*10)/10)
 return {values,referenceHz:ref,merged:readings.length-values.length,model:customModel(values,{octave,name:'Measured pitch collection'})}
}
// YIN-inspired cumulative mean normalized difference, followed by parabolic
// interpolation. Monophonic estimator; confidence is periodicity, not calibrated probability.
export function estimatePitch(input,sampleRate,{minHz=65,maxHz=2000,threshold=.12,minRms=.006}={}){
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000||!input||input.length<1024)return null
 const stride=Math.max(1,Math.floor(sampleRate/48000)),rate=sampleRate/stride,n=Math.floor(input.length/stride),x=new Float64Array(n)
 let mean=0
 for(let i=0;i<n;i++){let s=0;for(let j=0;j<stride;j++)s+=input[i*stride+j];x[i]=s/stride;mean+=x[i]}
 mean/=n;let power=0
 for(let i=0;i<n;i++){x[i]-=mean;power+=x[i]*x[i]}
 const rms=Math.sqrt(power/n)
 if(!Number.isFinite(rms)||rms<minRms)return null
 const minLag=Math.max(2,Math.floor(rate/maxHz)-1),maxLag=Math.min(Math.ceil(rate/minHz)+1,Math.floor(n/2)-1),window=n-maxLag-1
 if(maxLag<=minLag+2)return null
 const cmnd=new Float64Array(maxLag+2);cmnd[0]=1;let sum=0
 for(let t=1;t<=maxLag+1;t++){
  let d=0;for(let j=0;j<window;j++){const v=x[j]-x[j+t];d+=v*v}
  sum+=d;cmnd[t]=sum>0?d*t/sum:1
 }
 let lag=-1
 for(let t=minLag;t<maxLag;t++)if(cmnd[t]<threshold){while(t<maxLag&&cmnd[t+1]<cmnd[t])t++;lag=t;break}
 if(lag<0)return null
 const a=cmnd[lag-1],b=cmnd[lag],c=cmnd[lag+1],den=a-2*b+c
 const delta=Math.abs(den)>1e-12?Math.max(-.5,Math.min(.5,.5*(a-c)/den)):0
 const hz=rate/(lag+delta)
 if(!Number.isFinite(hz)||hz<minHz*0.998||hz>maxHz*1.002)return null
 return {hz,periodicity:Math.max(0,1-b),rms}
}
export function stablePitch(frames,{minFrames=5,maxSpread=12}={}){
 if(frames.length<minFrames||frames.some(p=>!p||!Number.isFinite(p.hz)||p.hz<=0||p.periodicity<.88))return null
 const hz=median(frames.map(p=>p.hz)),offsets=frames.map(p=>centsBetween(p.hz,hz)),spread=Math.max(...offsets)-Math.min(...offsets)
 return spread<=maxSpread?{hz,spread,periodicity:Math.min(...frames.map(p=>p.periodicity))}:null
}

// Explicit optional reference rotation; no change to the original distance metric.
export function referenceCandidates(model){
 if(!model.circle_ready)return [{model,offset:0,degree:0}]
 const steps=model.intervals_cents
 let offset=0
 return steps.map((_,degree)=>{
  const candidate={model:{...model,intervals_cents:[...steps.slice(degree),...steps.slice(0,degree)]},offset,degree}
  offset+=steps[degree];return candidate
 })
}
export function correctFrequency(hz,offset=0){
 if(!Number.isFinite(hz)||hz<=0||!Number.isFinite(offset)||Math.abs(offset)>50)throw Error('Invalid calibration.')
 return hz*2**(offset/1200)
}
