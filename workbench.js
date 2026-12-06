import {customModel,parsePositions,measuredPositions,centsBetween} from './workbench-core.js'
import {microphone} from './microphone.js'
import {modes} from './modes.js'
import {geographicGroups,placeMapMarkers} from './network-core.js'
import {validateCatalog,rankMatches,pitches} from './research.js'
import {wheel} from './wheel.js'
import {fmt} from './theory.js'
import {renderAnalysis} from './analysis-panel.js'
import {player} from './sound.js'
import {mountKeyboard} from './keyboard.js?v=workbench-1'
const by=id=>document.getElementById(id)
const node=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e}
const button=(text,action,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=action;return b}
const group=(cls,...children)=>{const d=node('div',undefined,cls);d.append(...children);return d}
const link=(text,href)=>{const a=node('a',text);a.href=href;return a}
const initial=[0,200,350,500,700,900,1050]
const round=n=>Number(n.toFixed(6))
const distanceText=d=>d===0?'0¢':d<.005?'<0.005¢':Number(d.toFixed(2))+'¢'
let model=customModel(initial),all=[],regions=[],catalogLoaded=false,selected=null,ranked=[],playing=false,voice='',stable=null,captured=[],micState='off'
function status(id,message,error=false){const e=by(id);e.textContent=message;e.classList.toggle('workbench-error',error)}
function feedback(frame){
 keyboard.highlight(frame)
 for(const root of [by('custom-wheel'),by('custom-comparison-wheel')]){
  for(const e of root.querySelectorAll('.sounding-degree'))e.classList.remove('sounding-degree')
  for(const p of frame){
   if(root.id==='custom-wheel'&&p.layer!==0)continue
   const m=p.layer?selected:model;if(!m)continue
   const index=m.circle_ready?p.index%m.intervals_cents.length:p.index
   const target=root.querySelector('[data-layer="'+p.layer+'"][data-degree="'+index+'"]')||root.querySelector('[data-endpoint-layer="'+p.layer+'"][data-endpoint-index="'+index+'"]')
   target?.classList.add('sounding-degree')
  }
 }
 const message=frame.length?frame.map(p=>(p.note||'Pitch '+(p.index+1))+' · '+p.hz.toFixed(2)+' Hz').join(' | '):playing?'Between pitches…':'Ready to play'
 by('custom-now').textContent=message;by('keyboard-now').textContent=message
}
const audio=player(v=>{playing=v;by('custom-play').textContent=v&&voice==='primary'?'■ Stop':'▶ Play scale';by('play-match').textContent=v&&voice==='secondary'?'■ Stop':'▶ Play matching scale';if(!v)feedback([])},feedback,{onManualFrame:feedback,onError:()=>status('editor-status','Audio stopped. Please retry.',true)})
const keyboard=mountKeyboard(by('micro-keyboard'),by('micro-keys'),audio,{onError:()=>status('editor-status','Keyboard audio could not start.',true)})
const mic=microphone((p,s,auto)=>{
 stable=s
 by('live-hz').textContent=p?p.hz.toFixed(2)+' Hz':'— Hz'
 by('live-stability').textContent=s?'Stable · spread '+s.spread.toFixed(1)+'¢':p?'Hold the note steady…':'Waiting for a clear periodic note'
 by('periodicity').style.width=(p?p.periodicity*100:0)+'%'
 by('capture').disabled=!s||captured.length>=48
 if(auto&&s)addCapture(s.hz)
},(state,message)=>{
 micState=state
 by('mic-start').disabled=state==='on'||state==='requesting'
 by('mic-stop').disabled=state!=='on'&&state!=='requesting'
 by('mic-state').textContent=state==='on'?'Microphone on · local analysis':state==='requesting'?'Waiting for permission…':state==='error'?(message||'Microphone unavailable'):'Microphone off'
 if(state!=='on'){stable=null;by('capture').disabled=true;by('live-hz').textContent='— Hz';by('live-stability').textContent='Start the microphone to measure a pitch.';by('periodicity').style.width='0%'}
})
function stopMic(){if(micState!=='off')mic.stop()}
function stopAudio(){audio.stop();keyboard.stop()}
function setMode(measure){
 stopMic();stopAudio()
 by('measure-panel').hidden=!measure
 by('mode-create').setAttribute('aria-pressed',String(!measure))
 by('mode-measure').setAttribute('aria-pressed',String(measure))
}
by('mode-create').onclick=()=>setMode(false)
by('mode-measure').onclick=()=>setMode(true)
by('mic-start').onclick=()=>{stopAudio();mic.start()}
by('mic-stop').onclick=()=>mic.stop()
by('auto-capture').onchange=e=>mic.setAutomatic(e.target.checked)
by('capture').onclick=()=>{if(stable)addCapture(stable.hz)}
function renderCaptured(){
 const ref=Number(by('measure-reference').value||0)
 by('captured').replaceChildren(...captured.map((hz,i)=>group('capture-row',node('span','Pitch '+(i+1)+' · '+hz.toFixed(3)+' Hz'),button('Remove',()=>{captured.splice(i,1);renderCaptured()}))))
 if(!captured.length)by('captured').append(node('p','No frequencies captured yet.','research-note'))
 by('measure-reference').replaceChildren(...captured.map((hz,i)=>new Option('Pitch '+(i+1)+' · '+hz.toFixed(3)+' Hz',String(i))))
 by('measure-reference').value=String(Math.min(ref,Math.max(0,captured.length-1)))
 by('use-measured').disabled=captured.length<2
 by('capture').disabled=!stable||captured.length>=48
}
function addCapture(hz){
 if(!Number.isFinite(hz)||hz<=0||hz>20000||captured.length>=48)return
 captured.push(hz);renderCaptured();status('measurement-result',captured.length+' readings retained. Review or remove any uncertain notes.')
}
by('clear-captures').onclick=()=>{captured=[];renderCaptured();status('measurement-result','')}
by('manual-hz-form').onsubmit=e=>{e.preventDefault();const hz=Number(by('manual-hz').value);if(hz>0&&hz<=20000){addCapture(hz);by('manual-hz').value=''}}
by('measure-span').onchange=()=>{by('measure-reference-wrap').hidden=by('measure-span').value!=='octave'}
by('use-measured').onclick=()=>{
 stopMic()
 try{
  const result=measuredPositions(captured,{octave:by('measure-span').value==='octave',referenceIndex:Number(by('measure-reference').value),tolerance:Number(by('merge-tolerance').value)})
  by('custom-name').value=result.model.name;by('custom-span').value=result.model.circle_ready?'octave':'open';by('custom-positions').value=result.values.join(' ')
  commit(result.model);status('measurement-result','Reference '+result.referenceHz.toFixed(3)+' Hz · '+result.values.length+' positions · '+result.merged+' repeated/nearby readings grouped. Original frequencies retained.')
  by('custom-matches').scrollIntoView({block:'start'})
 }catch(e){status('measurement-result',e.message,true)}
}
function formModel(){return customModel(parsePositions(by('custom-positions').value),{octave:by('custom-span').value==='octave',name:by('custom-name').value})}
function apply(){try{commit(formModel());return true}catch(e){status('editor-status',e.message,true);return false}}
function commit(next,{rebuild=true}={}){
 stopAudio();model=next;selected=null
 by('custom-positions').value=pitches(model).map(round).join(' ')
 by('custom-title').textContent=model.name
 by('custom-summary').textContent=model.notes_count+' pitches · '+(model.circle_ready?'Octave-repeating':'Open span')+' · '+fmt(model.intervals_cents.reduce((a,b)=>a+b,0))+'¢'
 by('custom-steps').textContent='Intervals: '+model.intervals_cents.map(fmt).join(' · ')+'¢'
 by('custom-wheel').innerHTML=wheel(model,0,'Sharps','Major')
 keyboard.update(model,0,'Sharps')
 status('editor-status','Model updated. Pitch values are not snapped to semitones.')
 if(rebuild)renderEditors()
 renderRanking()
}
function renderEditors(){
 const values=pitches(model),cap=model.circle_ready?12:24
 by('add-position').disabled=values.length>=cap
 by('custom-pitch-controls').replaceChildren(...values.map((p,i)=>{
  const label=node('span','Pitch '+(i+1))
  const num=node('input');num.type='number';num.step='any';num.value=round(p);num.setAttribute('aria-label','Pitch '+(i+1)+' cents')
  const slider=node('input');slider.type='range';slider.step='.1';slider.setAttribute('aria-label','Adjust pitch '+(i+1))
  slider.min=i?Math.ceil((values[i-1]+.1)*10)/10:0
  slider.max=i===0?0:i<values.length-1?Math.floor((values[i+1]-.1)*10)/10:model.circle_ready?1199.9:Math.min(6000,p+1200)
  slider.value=p;slider.disabled=i===0||Number(slider.max)<=Number(slider.min);num.disabled=i===0
  const change=v=>{
   try{
    const vals=pitches(model);vals[i]=Number(v)
    commit(customModel(vals,{octave:model.circle_ready,name:model.name}),{rebuild:false});num.value=round(vals[i])
   }catch(e){status('editor-status',e.message,true)}
  }
  slider.oninput=()=>change(slider.value);slider.onchange=()=>renderEditors()
  num.onchange=()=>{change(num.value);renderEditors()}
  const remove=button('−',()=>{const vals=pitches(model);vals.splice(i,1);commit(customModel(vals,{octave:model.circle_ready,name:model.name}))});remove.disabled=i===0||values.length<=2;remove.setAttribute('aria-label','Remove pitch '+(i+1))
  return group('pitch-edit-row',label,slider,num,remove)
 }))
}
by('apply-model').onclick=apply
by('custom-span').onchange=()=>{status('editor-status','Update the model to apply the selected span classification.')}
by('add-position').onclick=()=>{
 if(!apply())return
 const values=pitches(model)
 if(values.length>=(model.circle_ready?12:24))return
 const end=model.circle_ready?1200:values.at(-1),gaps=values.map((p,i)=>({p,g:(values[i+1]??end)-p})).sort((a,b)=>b.g-a.g)
 if(gaps[0].g<.2){status('editor-status','No remaining gap large enough to add a pitch.',true);return}
 values.push(round(gaps[0].p+gaps[0].g/2));values.sort((a,b)=>a-b);commit(customModel(values,{octave:model.circle_ready,name:model.name}))
}
by('reset-model').onclick=()=>{by('custom-span').value='octave';by('custom-name').value='My scale';commit(customModel(initial))}
function renderMatchMap(matches){
 const {groups,unmapped}=geographicGroups(matches,regions),markers=placeMapMarkers(groups),ns='http://www.w3.org/2000/svg'
 const svg=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e}
 const chart=svg('svg',{viewBox:'0 0 720 360',role:'group','aria-label':'Locations of the ten closest documented models'})
 chart.append(svg('image',{href:'globe-relief.jpg',width:720,height:360,preserveAspectRatio:'none'}))
 for(const p of markers){
  if(p.x!==p.mx||p.y!==p.my)chart.append(svg('line',{x1:p.x,y1:p.y,x2:p.mx,y2:p.my,stroke:'white','stroke-width':1.5}),svg('circle',{cx:p.x,cy:p.y,r:3,fill:'white'}))
  const names=[...new Set(p.nodes.map(n=>n.model.location||n.model.tradition||'Catalog entry'))].join(' / ')
  const g=svg('g',{class:'custom-map-marker',tabindex:0,role:'button','aria-label':names+' · '+p.nodes.length+' matching models'})
  g.append(svg('circle',{cx:p.mx,cy:p.my,r:22,fill:'#126269',stroke:'white','stroke-width':2.5}))
  const t=svg('text',{x:p.mx,y:p.my,fill:'white','font-size':17,'font-weight':700,'text-anchor':'middle','dominant-baseline':'central'});t.textContent=p.nodes.length;g.append(t)
  const title=svg('title',{});title.textContent=names+' · '+p.nodes.map(n=>n.model.name).join(', ');g.append(title)
  const choose=()=>{by('custom-map-selection').replaceChildren(node('strong',names),...p.nodes.map(n=>button(n.model.name+' · '+distanceText(n.distance),()=>select(n.model))))}
  g.onclick=choose;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};chart.append(g)
 }
 by('custom-match-map').replaceChildren(chart)
 by('custom-map-selection').replaceChildren()
 by('custom-map-note').textContent=markers.length+' mapped locations among the ten closest models; '+unmapped.length+' models have no map anchor. Locations are approximate catalog associations. Your custom or measured model has no inferred geographical origin. Natural Earth.'
}
function renderRanking(){
 by('custom-comparison').hidden=true
 if(!catalogLoaded){status('match-status','Loading catalog…');return}
 ranked=rankMatches(model,all)
 renderMatchMap(ranked.slice(0,10))
 status('match-status',ranked.length?'Compared against '+ranked.length+' compatible models. Showing the 10 closest; '+(all.length-ranked.length)+' incompatible span classifications excluded.':'No compatible documented models.')
 by('custom-ranking').replaceChildren(...ranked.slice(0,10).map(({model:m,distance:d},i)=>{
  const head=group('custom-match-head',node('strong',(i+1)+'. '+m.name),node('span',distanceText(d),'custom-distance'))
  const details=node('small',[m.location,m.tradition,m.variant].filter(Boolean).join(' · '))
  const evidence=node('small',m.audit_status||'Built-in theoretical reference')
  const card=group('custom-match-card',head,details,evidence,group('workbench-actions',button('Compare',()=>select(m)),link('Open documented model','./?model='+encodeURIComponent(m.id)),link('Geographical matches','network.html?model='+encodeURIComponent(m.id))))
  card.dataset.match=m.id;return card
 }))
}
function select(m){
 stopAudio();selected=m
 for(const card of by('custom-ranking').children)card.classList.toggle('chosen',card.dataset.match===m.id)
 by('custom-comparison').hidden=false
 by('comparison-title').textContent=model.name+' vs '+m.name
 by('custom-comparison-wheel').innerHTML=wheel(model,0,'Sharps','Major',m)
 by('custom-analysis').innerHTML=renderAnalysis(model,m,model.name)
 by('custom-comparison').scrollIntoView({block:'nearest'})
}
async function play(kind,note){
 stopMic()
 if(playing&&voice===kind){stopAudio();return}
 keyboard.stop();voice=kind
 try{await audio.startPlan({primary:model,secondary:selected,tonic:0,mode:kind,note})}catch(e){status('editor-status','Audio could not start. Tap Play to retry.',true)}
}
by('custom-play').onclick=()=>play('primary')
by('play-match').onclick=()=>{if(selected)play('secondary')}
by('find-custom').onclick=()=>{if(apply())by('custom-matches').scrollIntoView({block:'start'})}
for(const root of [by('custom-wheel'),by('custom-comparison-wheel')]){
 function audition(e){
  const target=e.target.closest('[data-degree],[data-endpoint-index]')
  if(!target)return
  const layer=Number(target.dataset.layer??target.dataset.endpointLayer),index=Number(target.dataset.degree??target.dataset.endpointIndex)
  if(layer===1&&!selected)return
  if(playing&&voice==='note')stopAudio()
  play('note',{layer,index})
 }
 root.onclick=audition
 root.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();audition(e)}}
}
by('micro-keys').addEventListener('pointerdown',stopMic,true)
document.addEventListener('keydown',e=>{if(by('micro-keyboard').open&&by('micro-keyboard').contains(document.activeElement)&&!e.ctrlKey&&!e.metaKey&&!e.altKey)stopMic()},true)
window.addEventListener('pagehide',()=>{stopMic();stopAudio()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopMic();stopAudio()}})
renderCaptured();commit(model)
fetch('catalog.json').then(r=>{if(!r.ok)throw Error('Catalog unavailable');return r.json()}).then(c=>{
 const report=validateCatalog(c,modes),invalid=new Set(report.invalid);all=[...c.scales,...modes].filter(m=>!invalid.has(m.id));regions=c.regions;catalogLoaded=true
 const seed=all.find(m=>m.id===new URLSearchParams(location.search).get('model'))
 if(seed){try{const next=customModel(pitches(seed).map(round),{octave:seed.circle_ready,name:seed.name+' (custom copy)'});by('custom-name').value=next.name;by('custom-span').value=next.circle_ready?'octave':'open';commit(next);return}catch{status('editor-status','This catalog model exceeds editor limits; the default scale is available.',true)}}
 renderRanking()
}).catch(()=>status('match-status','Catalog unavailable. You can still create and play your own model.',true))
