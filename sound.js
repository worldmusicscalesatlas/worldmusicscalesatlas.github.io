import {positions} from './theory.js'
export function frequencies(model,tonic){
 const hz=440*2**((60+tonic-69)/12)
 return positions(model.intervals_cents).map(cents=>hz*2**(cents/1200))
}
export const instruments=['piano']
export const canPair=(a,b)=>Boolean(a&&b&&a.circle_ready===b.circle_ready&&a.intervals_cents.length===b.intervals_cents.length)
export function playbackPlan({primary,secondary,tonic=0,mode='primary',direction='both',note,playlist}){
 if(!['ascending','descending','both'].includes(direction))throw Error('Unknown playback direction')
 if(!Number.isFinite(tonic))throw Error('Invalid reference pitch')
 const sequence=(m,layer)=>{
  if(!m||!m.intervals_cents.length||m.intervals_cents.some(v=>!Number.isFinite(v)||v<=0))throw Error('Invalid pitch model')
  const cents=positions(m.intervals_cents)
  const list=frequencies(m,tonic).map((hz,index)=>({hz,index,layer,cents:cents[index]}))
  if(list.some(p=>!Number.isFinite(p.hz)||p.hz<=0))throw Error('Invalid pitch frequency')
  return direction==='descending'?[...list].reverse():direction==='both'?[...list,...list.slice(0,-1).reverse()]:list
 }
 if(mode==='playlist'){
  if(!Array.isArray(playlist)||!playlist.length||playlist.length>20)throw Error('Playlist requires 1–20 models')
  return playlist.flatMap((m,i)=>sequence(m,i).map(p=>[p]))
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
const MASTER_LIMIT=.35, NOTE_LEVEL=.23
const DEFAULT_TEMPO=120, NOTE_FRACTION=.88
const noteDuration=beat=>beat*NOTE_FRACTION
export function player(onChange,onFrame=()=>{},env={}){
 let context,run=null,manual=null,generation=0,volume=.6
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
  generation++;const old=run,keys=manual;run=null;manual=null;clearRun(old);clearRun(keys);env.onManualFrame?.([]);onFrame([]);onChange(false)
 }
 function getContext(){
  if(!context||context.state==='closed'){
   context=factory()
   const ctx=context
   ctx.addEventListener?.('statechange',()=>{if(context===ctx&&(run?.bus||manual?.bus)&&ctx.state!=='running')stop()})
  }
  return context
 }
 async function resumeAudio(ctx){
  if(ctx.state==='running')return
  let timer
  try{await Promise.race([ctx.resume(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Audio permission is blocked. Tap Play or a musical key to retry.')),2000)})])}finally{clearTimeout(timer)}
  if(ctx.state!=='running')throw Error('Audio could not start')
 }
 function manualFrame(){
  env.onManualFrame?.(manual?[...manual.keys.values()].filter(k=>k.release).map(k=>k.pitch):[])
 }
 async function press(key,pitch){
  if(!pitch||!Number.isFinite(pitch.hz)||pitch.hz<=0)throw Error('Invalid keyboard frequency')
  if(run)stop()
  if(!manual)manual={keys:new Map(),voices:new Set(),frame:null,bus:null}
  const r=manual
  if(r.keys.has(key)||r.keys.size>=6||r.voices.size>=6)return
  const k={pitch,release:null,released:false,pressedAt:Date.now()};r.keys.set(key,k)
  try{
   const ctx=getContext()
   if(ctx.state!=='running')await resumeAudio(ctx)
   if(manual!==r||r.keys.get(key)!==k)return
   if(k.released&&Date.now()-k.pressedAt>500){r.keys.delete(key);return}
   if(ctx.state!=='running')throw Error('Audio could not start')
   if(r.voices.size>=6){r.keys.delete(key);return}
   if(!r.bus){r.bus=ctx.createGain();r.bus.gain.value=volume*MASTER_LIMIT;r.bus.connect(ctx.destination)}
   k.release=voice(r,pitch.hz,ctx.currentTime+.008,noteDuration(60/DEFAULT_TEMPO),NOTE_LEVEL,()=>{
    if(manual===r&&r.keys.get(key)===k){r.keys.delete(key);manualFrame()}
   })
   if(k.released){r.keys.delete(key);k.release()}
   manualFrame()
  }catch(error){if(manual===r){r.keys.delete(key);manualFrame();throw error}}
 }
 function release(key){
  const k=manual?.keys.get(key);if(!k)return
  if(!k.release){k.released=true;return}
  manual.keys.delete(key);k.release();manualFrame()
 }
 function releaseKeys(){if(manual){const old=manual;manual=null;clearRun(old);manualFrame()}}
 function setVolume(value){
  volume=bounded(value,60,0,100)/100
  if(run?.bus){const now=context.currentTime;run.bus.gain.cancelScheduledValues(now);run.bus.gain.setTargetAtTime(volume*MASTER_LIMIT,now,.015)}
 }
 function voice(r,hz,at,duration,level=NOTE_LEVEL,onDone=()=>{}){
  if(!Number.isFinite(hz)||hz<=0)throw Error('Invalid frequency')
  // A struck-string approximation: bright attack, rapidly decaying upper harmonics,
  // and a longer fundamental. Harmonics are exact multiples, never detuned.
  const osc=context.createOscillator(),gain=context.createGain()
  const nyquist=(context.sampleRate||48000)/2
  const amplitudes=[0,1,.48,.26,.14,.08,.04,.025]
  const real=new Float32Array(amplitudes.length),imag=new Float32Array(amplitudes.map((v,i)=>i*hz<nyquist?v:0))
  osc.frequency.setValueAtTime(hz,at)
  osc.setPeriodicWave(context.createPeriodicWave(real,imag))
  // A low-pass sweep softens the higher partials as the struck note decays.
  // It shapes timbre, not oscillator frequency.
  const tone=typeof context.createBiquadFilter==='function'?context.createBiquadFilter():null
  if(tone){
   tone.type='lowpass';tone.Q.value=.15
   const high=Math.min(nyquist*.9,hz*8),low=Math.min(high,Math.max(hz*2.2,400))
   tone.frequency.setValueAtTime(high,at)
   tone.frequency.exponentialRampToValueAtTime(low,at+duration*.65)
   osc.connect(tone);tone.connect(gain)
  }else osc.connect(gain)
  gain.connect(r.bus)
  const attack=Math.min(.009,duration*.08),release=Math.min(.065,duration*.25),hold=at+duration-release
  gain.gain.setValueAtTime(0,at)
  gain.gain.linearRampToValueAtTime(level,at+attack)
  gain.gain.exponentialRampToValueAtTime(level*.48,at+attack+(hold-at-attack)*.22)
  gain.gain.exponentialRampToValueAtTime(level*.12,hold)
  gain.gain.linearRampToValueAtTime(0,at+duration)
  r.voices.add(osc)
  osc.onended=()=>{r.voices.delete(osc);osc.disconnect();tone?.disconnect();gain.disconnect();onDone()}
  osc.start(at);osc.stop(at+duration+.006)
  return ()=>{const now=Math.max(context.currentTime,at+.055);try{gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.012);osc.stop(now+.05)}catch{}}
 }
 function schedule(r,at){
  r.start=at;r.end=at+r.plan.length*r.beat;r.index=-1
  for(let i=0;i<r.plan.length;i++)for(const p of r.plan[i])voice(r,p.hz,at+i*r.beat,noteDuration(r.beat))
 }
 function tick(r){
  if(run!==r||r.token!==generation)return
  if(context.state!=='running'){stop();return}
  const now=context.currentTime
  if(now>=r.end){stop();return
  }else if(now>=r.start){
   const i=Math.min(r.plan.length-1,Math.floor((now-r.start)/r.beat))
   const next=now-(r.start+i*r.beat)<noteDuration(r.beat)?i:-1
   if(next!==r.index){r.index=next;onFrame(next<0?[]:r.plan[next])}
  }
  r.frame=request(()=>{r.frame=null;try{tick(r)}catch(error){if(run===r){stop();env.onError?.(error)}}})
 }
 async function startPlan(options,settings={}){
  const plan=playbackPlan({...options,direction:'both'})
  const beat=60/bounded(settings.tempo,DEFAULT_TEMPO,40,200)
  stop();const token=generation
  const r={token,plan,beat,voices:new Set(),frame:null,bus:null}
  run=r;onChange(true)
  try{
   getContext()
   if(context.state!=='running')await resumeAudio(context)
   if(run!==r||token!==generation)return
   if(context.state!=='running')throw Error('Audio could not start')
   r.bus=context.createGain();r.bus.gain.value=volume*MASTER_LIMIT;r.bus.connect(context.destination)
   r.first=context.currentTime+.03;schedule(r,r.first);tick(r)
  }catch(error){if(run===r){stop();throw error}}
 }
 return {stop,setVolume,startPlan,press,release,releaseKeys,async start(model,tonic){return startPlan({primary:model,tonic,mode:'primary'})}}
}
