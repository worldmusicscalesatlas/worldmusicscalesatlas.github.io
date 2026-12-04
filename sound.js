import {positions} from './theory.js'
export function frequencies(model,tonic){
 const hz=440*2**((60+tonic-69)/12)
 return positions(model.intervals_cents).map(cents=>hz*2**(cents/1200))
}
export const instruments=['triangle','piano','flute','strings']
export const canPair=(a,b)=>Boolean(a&&b&&a.circle_ready===b.circle_ready&&a.intervals_cents.length===b.intervals_cents.length)
export function playbackPlan({primary,secondary,tonic=0,mode='primary',direction='ascending',note}){
 if(!['ascending','descending','both'].includes(direction))throw Error('Unknown playback direction')
 if(!Number.isFinite(tonic))throw Error('Invalid reference pitch')
 const sequence=(m,layer)=>{
  if(!m||!m.intervals_cents.length||m.intervals_cents.some(v=>!Number.isFinite(v)||v<=0))throw Error('Invalid pitch model')
  const cents=positions(m.intervals_cents)
  const list=frequencies(m,tonic).map((hz,index)=>({hz,index,layer,cents:cents[index]}))
  if(list.some(p=>!Number.isFinite(p.hz)||p.hz<=0))throw Error('Invalid pitch frequency')
  return direction==='descending'?[...list].reverse():direction==='both'?[...list,...list.slice(0,-1).reverse()]:list
 }
 if(mode==='note'){
  const m=note?.layer===0?primary:note?.layer===1?secondary:null
  if(!m||!Number.isInteger(note.index)||note.index<0||note.index>m.intervals_cents.length)throw Error('Invalid pitch index')
  const hz=frequencies(m,tonic)[note.index]
  if(!Number.isFinite(hz)||hz<=0)throw Error('Invalid pitch frequency')
  return [[{hz,index:note.index,layer:note.layer,cents:positions(m.intervals_cents)[note.index]}]]
 }
 if(mode==='primary'||mode==='secondary')return sequence(mode==='primary'?primary:secondary,mode==='primary'?0:1).map(p=>[p])
 const a=sequence(primary,0),b=sequence(secondary,1)
 if(mode==='sequential')return [...a,...b].map(p=>[p])
 if(!['alternating','together'].includes(mode)||!canPair(primary,secondary))throw Error('Paired listening requires equal pitch counts and the same span classification')
 return a.flatMap((p,i)=>mode==='together'?[[p,b[i]]]:[[p],[b[i]]])
}
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const bounded=(n,fallback,lo,hi)=>Number.isFinite(Number(n))?clamp(Number(n),lo,hi):fallback
// Timbres are synthesized, not recordings or claims about traditional instrument sound.
const harmonics={piano:[0,1,.42,.18,.1,.05],flute:[0,1,.1,.035],strings:[0,1,.48,.29,.2,.13,.09]}
const MASTER_LIMIT=.35, NOTE_LEVEL=.23, DRONE_LEVEL=.055, MAX_LOOP_SECONDS=600
export function player(onChange,onFrame=()=>{},env={}){
 let context,run=null,generation=0,volume=.6
 const request=env.requestFrame|| (fn=>requestAnimationFrame(fn))
 const cancel=env.cancelFrame|| (id=>cancelAnimationFrame(id))
 const factory=env.createContext|| (()=>{const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)throw Error('Web Audio is unavailable');return new C()})
 function clearRun(r){
  if(!r)return
  if(r.frame!==null)cancel(r.frame)
  if(r.bus){
   const now=context.currentTime
   try{r.bus.gain.cancelScheduledValues(now);r.bus.gain.setTargetAtTime(0,now,.004)}catch{}
   for(const v of r.voices){try{v.stop(now+.025)}catch{}}
   // A disconnected bus cannot leak sound even if a browser delays onended.
   setTimeout(()=>{try{r.bus.disconnect()}catch{}},60)
  }
 }
 function stop(){
  generation++;const old=run;run=null;clearRun(old);onFrame([]);onChange(false)
 }
 function setVolume(value){
  volume=bounded(value,60,0,100)/100
  if(run?.bus){const now=context.currentTime;run.bus.gain.cancelScheduledValues(now);run.bus.gain.setTargetAtTime(volume*MASTER_LIMIT,now,.015)}
 }
 function voice(r,hz,at,duration,instrument,drone=false){
  if(!Number.isFinite(hz)||hz<=0)throw Error('Invalid frequency')
  const osc=context.createOscillator(),gain=context.createGain()
  const level=drone?DRONE_LEVEL:NOTE_LEVEL
  osc.frequency.setValueAtTime(hz,at)
  if(drone)osc.type='sine'
  else if(instrument==='triangle')osc.type='triangle'
  else{
   const amps=harmonics[instrument],real=new Float32Array(amps.length),imag=new Float32Array(amps)
   osc.setPeriodicWave(context.createPeriodicWave(real,imag))
  }
  osc.connect(gain);gain.connect(r.bus)
  const attack=Math.min(duration*.18,instrument==='strings'&&!drone ? .045 : .018)
  const release=Math.min(duration*.25,.055)
  gain.gain.setValueAtTime(0,at)
  gain.gain.linearRampToValueAtTime(level,at+attack)
  const hold=at+duration-release
  if(instrument==='piano'&&!drone)gain.gain.exponentialRampToValueAtTime(level*.22,hold)
  else gain.gain.setValueAtTime(level,hold)
  gain.gain.linearRampToValueAtTime(0,at+duration)
  r.voices.add(osc)
  osc.onended=()=>{r.voices.delete(osc);osc.disconnect();gain.disconnect()}
  osc.start(at);osc.stop(at+duration+.006)
 }
 function schedule(r,at){
  r.start=at;r.end=at+r.plan.length*r.beat;r.index=-1
  for(let i=0;i<r.plan.length;i++)for(const p of r.plan[i])voice(r,p.hz,at+i*r.beat,r.beat*.88,r.instrument)
  if(r.drone)voice(r,r.droneHz,at,r.end-at,'triangle',true)
 }
 function tick(r){
  if(run!==r||r.token!==generation)return
  if(context.state!=='running'){stop();return}
  const now=context.currentTime
  if(now>=r.end){
   if(!r.loop||now-r.first+r.plan.length*r.beat>MAX_LOOP_SECONDS){stop();return}
   schedule(r,now+.03);onFrame([])
  }else if(now>=r.start){
   const i=Math.min(r.plan.length-1,Math.floor((now-r.start)/r.beat))
   const next=now-(r.start+i*r.beat)<r.beat*.88?i:-1
   if(next!==r.index){r.index=next;onFrame(next<0?[]:r.plan[next])}
  }
  r.frame=request(()=>{r.frame=null;try{tick(r)}catch(error){if(run===r){stop();env.onError?.(error)}}})
 }
 async function startPlan(options,settings={}){
  const plan=playbackPlan(options)
  const instrument=instruments.includes(settings.instrument)?settings.instrument:'triangle'
  const beat=60/bounded(settings.tempo,120,40,200)
  stop();const token=generation
  const r={token,plan,beat,instrument,loop:options.mode!=='note'&&Boolean(settings.loop),drone:options.mode!=='note'&&Boolean(settings.drone),droneHz:440*2**((60+(options.tonic??0)-69)/12),voices:new Set(),frame:null,bus:null}
  run=r;onChange(true)
  try{
   if(!context||context.state==='closed'){
    context=factory()
    const ctx=context
    ctx.addEventListener?.('statechange',()=>{if(context===ctx&&run?.bus&&ctx.state!=='running')stop()})
   }
   if(context.state!=='running')await context.resume()
   if(run!==r||token!==generation)return
   if(context.state!=='running')throw Error('Audio could not start')
   r.bus=context.createGain();r.bus.gain.value=volume*MASTER_LIMIT;r.bus.connect(context.destination)
   r.first=context.currentTime+.03;schedule(r,r.first);tick(r)
  }catch(error){if(run===r){stop();throw error}}
 }
 return {stop,setVolume,startPlan,async start(model,tonic){return startPlan({primary:model,tonic,mode:'primary'})}}
}
