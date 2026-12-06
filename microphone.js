import {estimatePitch,stablePitch,centsBetween} from './workbench-core.js'
export function microphone(onFrame,onState,{media=()=>navigator.mediaDevices,context=()=>new (window.AudioContext||window.webkitAudioContext)()}={}){
 let token=0,stream=null,ctx=null,source=null,analyser=null,timer=null,frames=[],lastAuto=null,automatic=false
 function cleanup(){
  clearInterval(timer);timer=null
  try{source?.disconnect()}catch{}
  try{analyser?.disconnect()}catch{}
  for(const t of stream?.getTracks()||[])t.stop()
  const old=ctx;ctx=null;stream=null;source=null;analyser=null;frames=[];lastAuto=null
  if(old&&old.state!=='closed')old.close().catch(()=>{})
 }
 function stop(){token++;cleanup();onState('off');onFrame(null,null,false)}
 async function start(){
  stop();const current=token;onState('requesting')
  let pending=null
  try{
   if(!media()?.getUserMedia)throw Error('Microphone access requires a supported secure browser.')
   pending=await media().getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false})
   if(current!==token){for(const t of pending.getTracks())t.stop();return}
   stream=pending;ctx=context();await ctx.resume()
   if(current!==token)return
   if(ctx.state!=='running')throw Error('Audio input could not start.')
   source=ctx.createMediaStreamSource(stream);analyser=ctx.createAnalyser();analyser.fftSize=4096
   source.connect(analyser) // Never connect microphone audio to the speakers.
   const buffer=new Float32Array(analyser.fftSize)
   for(const t of stream.getTracks())t.addEventListener('ended',()=>{if(current===token)stop()},{once:true})
   onState('on')
   timer=setInterval(()=>{
    if(current!==token)return
    try{
     analyser.getFloatTimeDomainData(buffer)
     const p=estimatePitch(buffer,ctx.sampleRate)
     if(!p){frames=[];lastAuto=null;onFrame(null,null,false);return}
     frames.push(p);if(frames.length>5)frames.shift()
     const stable=stablePitch(frames)
     let capture=false
     if(automatic&&stable&&(lastAuto===null||Math.abs(centsBetween(stable.hz,lastAuto))>18)){lastAuto=stable.hz;capture=true}
     onFrame(p,stable,capture)
    }catch{stop();onState('error','Pitch tracking stopped. Please retry.')}
   },100)
  }catch(e){if(current!==token)return;cleanup();onState('error',e?.name==='NotAllowedError'?'Microphone permission denied. You can enter frequencies manually.':e?.message||'Microphone unavailable.')}
 }
 return {start,stop,setAutomatic(value){automatic=Boolean(value);lastAuto=null}}
}
