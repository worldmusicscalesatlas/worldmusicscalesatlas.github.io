import {positions,fmt,names,nearest} from './theory.js'
import {intervalColor,keyboardMonitor} from './compare.js?v=instrument-2'
export function keyboardRows(model,tonic=0,pref='Sharps'){
 const p=positions(model.intervals_cents),n=model.intervals_cents.length
 const cyclic=model.circle_ready,rows=cyclic?[p.slice(0,-1),p.map(v=>v+1200)]:Array.from({length:Math.ceil(p.length/8)},(_,i)=>p.slice(i*8,(i+1)*8))
 const keyRows=cyclic&&n>8?['asdfghjkl;\'z','qwertyuiop[]\\']:['asdfghjk','qwertyuio','zxcvbnmlp'],base=440*2**((60+tonic-69)/12)
 let index=0
 return rows.map((row,r)=>row.map((cents,j)=>{
  const abs=tonic*100+cents,near=nearest(abs),delta=abs-near,octave=4+Math.floor(near/1200),note=names(pref)[((near/100)%12+12)%12]+(Math.abs(delta)<.001?'':delta>0?'↑':'↓')+octave
  const keyboardIndex=index++,degree=cyclic?keyboardIndex%n:keyboardIndex
  return {keyboardIndex,index:degree,layer:0,cents,hz:base*2**(cents/1200),key:keyRows[r]?.[j]||'',note,color:intervalColor(model.intervals_cents[degree]),reference:cyclic?degree===0:keyboardIndex===0}
 }))
}
// Compact numeric feedback, shared by the main instrument and mobile pitch map.
export function formatPlaybackFrame(frame,models){
 return frame.map(p=>{
  const model=models[p.layer],cyclic=model?.circle_ready
  const number=cyclic?p.index%model.intervals_cents.length+1:p.index+1
  const prefix=p.layer?'Comparison ':models[1]?'Primary ':''
  return prefix+(cyclic?'Degree ':'Pitch ')+number+' · '+p.hz.toFixed(2)+' Hz'
 }).join(' | ')
}
export function mountKeyboard(panel,keys,audio,{onError=()=>{}}={}){
 let rows=[],flat=[],signature='',held=new Map(),mode='lower',modelKey=''
 const tabs=panel.querySelector('#keyboard-octaves'),monitor=panel.querySelector('#keyboard-monitor')
 function setMode(next){mode=next;keys.dataset.octaves=next;for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.octave===next))}
 for(const b of tabs.querySelectorAll('button'))b.onclick=()=>{stop();setMode(b.dataset.octave)}
 setMode(mode)
 const byIndex=i=>keys.querySelector('[data-pitch-index="'+i+'"]')
 const stop=()=>{held.clear();audio.releaseKeys();highlight([])}
 function highlight(frame){
  const primary=frame.filter(p=>p.layer===0)
  const ids=new Set(primary.map(p=>p.keyboardIndex??p.index)),degrees=new Set(primary.map(p=>keys.dataset.cyclic==='true'?p.index%rows[0].length:p.index))
  for(const g of monitor.querySelectorAll('[data-monitor-degree]'))g.classList.toggle('monitor-sounding',degrees.has(Number(g.dataset.monitorDegree)))
  for(const key of keys.querySelectorAll('button'))key.classList.toggle('key-sounding',ids.has(Number(key.dataset.pitchIndex)))
 }
 function press(id,pitch){
  if(!pitch||held.has(id))return
  held.set(id,pitch)
  // One voice per input, including chords via simultaneous pointers/keys.
  audio.press(id,pitch).catch(()=>{held.delete(id);onError()})
 }
 function release(id){if(!held.has(id))return;held.delete(id);audio.release(id)}
 function update(model,tonic,pref){
  const next=JSON.stringify([model.id,model.intervals_cents,model.circle_ready,tonic,pref])
  if(signature===next)return
  stop();signature=next;rows=keyboardRows(model,tonic,pref);flat=rows.flat()
  keys.dataset.cyclic=String(model.circle_ready);tabs.hidden=!model.circle_ready
  if(modelKey!==model.id){modelKey=model.id;setMode('lower')}
  monitor.innerHTML=keyboardMonitor(model,tonic,pref)
  keys.style.setProperty('--mobile-key-rows',Math.ceil(Math.max(...rows.map(r=>r.length))/4))
  panel.querySelector('#keyboard-range').textContent=model.circle_ready?'Two octaves · '+flat.length+' keys':'Documented pitch span · '+flat.length+' keys'
  panel.querySelector('#keyboard-range-note').textContent=model.circle_ready?'Second octave repeats the numerical pitch pattern; this is not a claim about traditional register or melodic practice.':'Open-span model: only documented pitches are available; no octave repetition is assumed.'
  keys.replaceChildren(...rows.map((row,i)=>{
   const wrap=document.createElement('div');wrap.className='keyboard-row';wrap.dataset.row=i
   const label=document.createElement('p');label.className='keyboard-row-label';label.textContent=model.circle_ready?(i?'Upper octave':'Lower octave'):'Pitch group '+(i+1)
   const grid=document.createElement('div');grid.className='keyboard-keys';grid.style.setProperty('--key-count',row.length)
   for(const p of row){
    const b=document.createElement('button');b.type='button';b.className='micro-key'+(p.reference?' key-reference':'')
    b.dataset.pitchIndex=p.keyboardIndex;b.dataset.cents=p.cents;b.dataset.hz=p.hz;b.dataset.degree=p.index
    b.style.setProperty('--degree-color',p.color||'var(--muted)')
    b.setAttribute('aria-label',p.note+' · '+fmt(p.cents)+' cents · '+p.hz.toFixed(2)+' hertz')
    if(p.key)b.setAttribute('aria-keyshortcuts',p.key.toUpperCase())
    for(const [className,value] of [['key-degree',p.reference?'1':String(p.index+1)],['key-note',p.note],['key-cents',fmt(p.cents)+'¢'],['key-shortcut',p.key.toUpperCase()]]){
     if(className==='key-shortcut'&&!value)continue
     const s=document.createElement('span');s.className=className;s.textContent=value;b.append(s)
    }
    grid.append(b)
   }
   wrap.append(label,grid);return wrap
  }))
 }
 panel.addEventListener('toggle',()=>{if(panel.open)keys.focus({preventScroll:true});else stop()})
 keys.addEventListener('pointerdown',e=>{
  const b=e.target.closest('button[data-pitch-index]');if(!b||e.button!==0)return
  e.preventDefault();b.focus({preventScroll:true});b.setPointerCapture?.(e.pointerId);press('pointer:'+e.pointerId,flat[Number(b.dataset.pitchIndex)])
 })
 keys.addEventListener('pointermove',e=>{
  const id='pointer:'+e.pointerId;if(!held.has(id))return
  const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-pitch-index]');if(!b||!keys.contains(b))return
  const next=flat[Number(b.dataset.pitchIndex)];if(next===held.get(id))return
  release(id);press(id,next)
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'])keys.addEventListener(type,e=>release('pointer:'+e.pointerId))
 // Native button activation for assistive technology and Enter/Space.
 keys.addEventListener('click',e=>{const b=e.target.closest('button[data-pitch-index]');if(b&&e.detail===0){const id='accessible:'+b.dataset.pitchIndex;press(id,flat[Number(b.dataset.pitchIndex)]);setTimeout(()=>release(id),350)}})
 document.addEventListener('keydown',e=>{
  if(!panel.open||panel.closest('[hidden]')||!panel.contains(document.activeElement)||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
  const p=flat.find(p=>p.key===e.key.toLowerCase());if(!p)return
  e.preventDefault();if(!e.repeat)press('key:'+e.code,p)
 })
 document.addEventListener('keyup',e=>release('key:'+e.code))
 panel.addEventListener('focusout',e=>{if(!panel.contains(e.relatedTarget))stop()})
 window.addEventListener('blur',stop);window.addEventListener('pagehide',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 return {update,highlight,stop}
}
