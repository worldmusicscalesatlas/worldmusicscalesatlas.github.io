import {customModel,parsePositions,measuredPositions,centsBetween,referenceCandidates,correctFrequency} from './workbench-core.js'
import {microphone} from './microphone.js'
import {modes} from './modes.js'
import {geographicGroups,placeMapMarkers} from './network-core.js'
import {validateCatalog,rankMatches,pitches,rankReferenceCandidates} from './research.js'
import {wheel,rotateModel,rotateTonic} from './wheel.js'
import {documentFor,validateDocument,modelFromDocument,exportScale,importScale,readLibrary,writeLibrary,referenceAfterRemoval,shareURL,shareInput} from './scale-io.js'
import {fmt} from './theory.js'
import {renderAnalysis} from './analysis-panel.js'
import {player} from './sound.js?v=shared-piano-1'
import {mountKeyboard} from './keyboard.js?v=stability-1'
const by=id=>document.getElementById(id)
const node=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e}
const button=(text,action,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=action;return b}
const group=(cls,...children)=>{const d=node('div',undefined,cls);d.append(...children);return d}
const link=(text,href)=>{const a=node('a',text);a.href=href;return a}
const initial=[0,200,350,500,700,900,1050]
const round=n=>Number(n.toFixed(6))
const distanceText=d=>d===0?'0¢':d<.005?'<0.005¢':Number(d.toFixed(2))+'¢'
let model=customModel(initial),all=[],regions=[],catalogLoaded=false,selected=null,ranked=[],playing=false,voice='',comparisonAudition=false,stable=null,captured=[],micState='off',tonic=0,spelling='Sharps',offset=0,referenceIndex=0,library={draft:null,saved:[]},undo=[],redo=[],lastDoc=null,restoring=false,ready=false,storageBlocked=false
const params=new URLSearchParams(location.search),shared=shareInput(location.href)
try{library=readLibrary(localStorage)}catch{storageBlocked=true;status('library-status','Local collection could not be read. Import a backup or use this session without saving.',true)}
function status(id,message,error=false){const e=by(id);e.textContent=message;e.classList.toggle('workbench-error',error)}
function feedback(frame){
 keyboard.highlight(voice==='note'&&comparisonAudition&&ranked.find(r=>r.model.id===selected?.id)?.referenceDegree?frame.filter(p=>p.layer!==0):frame)
 for(const root of [by('custom-wheel'),by('custom-comparison-wheel')]){
  for(const e of root.querySelectorAll('.sounding-degree'))e.classList.remove('sounding-degree')
  for(const p of frame){
   if(root.id==='custom-wheel'&&(p.layer!==0||(voice==='note'&&comparisonAudition)))continue
   if(root.id==='custom-comparison-wheel'&&p.layer===0&&ranked.find(r=>r.model.id===selected?.id)?.referenceDegree&&!(voice==='note'&&comparisonAudition))continue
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
 by('calibrate').disabled=!s
 if(auto&&s)addCapture(s.hz)
},(state,message)=>{
 micState=state
 by('mic-start').disabled=state==='on'||state==='requesting'
 by('mic-stop').disabled=state!=='on'&&state!=='requesting'
 by('mic-state').textContent=state==='on'?'Microphone on · local analysis':state==='requesting'?'Waiting for permission…':state==='error'?(message||'Microphone unavailable'):'Microphone off'
 if(state!=='on'){stable=null;by('capture').disabled=true;by('calibrate').disabled=true;by('live-hz').textContent='— Hz';by('live-stability').textContent='Start the microphone to measure a pitch.';by('periodicity').style.width='0%'}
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
 const ref=referenceIndex
 by('captured').replaceChildren(...captured.map((hz,i)=>group('capture-row',node('span','Pitch '+(i+1)+' · '+hz.toFixed(3)+' Hz'+(offset?' · corrected '+correctFrequency(hz,offset).toFixed(3)+' Hz':'')),button('Remove',()=>{captured.splice(i,1);referenceIndex=referenceAfterRemoval(referenceIndex,i,captured.length);renderCaptured();persist()}))))
 if(!captured.length)by('captured').append(node('p','No frequencies captured yet.','research-note'))
 by('measure-reference').replaceChildren(new Option('Choose reference','-1'),...captured.map((hz,i)=>new Option('Pitch '+(i+1)+' · '+hz.toFixed(3)+' Hz',String(i))))
 by('measure-reference').value=String(ref>=0&&ref<captured.length?ref:-1)
 by('use-measured').disabled=captured.length<2||(by('measure-span').value==='octave'&&referenceIndex<0)
 by('capture').disabled=!stable||captured.length>=48
}
function addCapture(hz){
 if(!Number.isFinite(hz)||hz<=0||hz>20000||captured.length>=48)return
 captured.push(hz);if(captured.length===1)referenceIndex=0;renderCaptured();persist();status('measurement-result',captured.length+' readings retained. Review or remove any uncertain notes.')
}
by('clear-captures').onclick=()=>{captured=[];referenceIndex=-1;renderCaptured();persist();status('measurement-result','')}
by('manual-hz-form').onsubmit=e=>{e.preventDefault();const hz=Number(by('manual-hz').value);if(hz>0&&hz<=20000){addCapture(hz);by('manual-hz').value=''}}
by('measure-span').onchange=()=>{by('measure-reference-wrap').hidden=by('measure-span').value!=='octave';renderCaptured();persist()}
by('measure-reference').onchange=e=>{referenceIndex=Number(e.target.value);renderCaptured();persist()}
by('merge-tolerance').onchange=()=>{const v=Number(by('merge-tolerance').value);if(!Number.isFinite(v)||v<0||v>25)by('merge-tolerance').value='8';persist()}
function showCalibration(){by('calibration-status').textContent=offset?'Applied frequency correction: '+offset.toFixed(3)+'¢ (raw readings unchanged)':'No calibration correction applied.'}
by('calibrate').onclick=()=>{if(!stable)return;const hz=Number(by('calibration-known').value),correction=centsBetween(hz,stable.hz);if(!Number.isFinite(correction)||Math.abs(correction)>50){status('calibration-status','Known tone must be within 50¢ of the stable reading.',true);return}offset=correction;showCalibration();renderCaptured();persist()}
by('calibration-reset').onclick=()=>{offset=0;showCalibration();renderCaptured();persist()}
by('use-measured').onclick=()=>{
 stopMic()
 try{
  const result=measuredPositions(captured.map(hz=>correctFrequency(hz,offset)),{octave:by('measure-span').value==='octave',referenceIndex,tolerance:Number(by('merge-tolerance').value)})
  by('custom-name').value=result.model.name;by('custom-span').value=result.model.circle_ready?'octave':'open';by('custom-positions').value=result.values.join(' ')
  commit(result.model);status('measurement-result','Reference '+result.referenceHz.toFixed(3)+' Hz · '+result.values.length+' positions · '+result.merged+' repeated/nearby readings grouped. Original frequencies retained.')
  by('custom-matches').scrollIntoView({block:'start'})
 }catch(e){status('measurement-result',e.message,true)}
}
function formModel(){return customModel(parsePositions(by('custom-positions').value),{octave:by('custom-span').value==='octave',name:by('custom-name').value})}
function apply(){try{commit(formModel());return true}catch(e){status('editor-status',e.message,true);return false}}
function snapshot(){return documentFor(model,{tonic,spelling,readings:captured,referenceIndex,measurement:{octave:by('measure-span').value==='octave',tolerance:Math.max(0,Math.min(25,Number(by('merge-tolerance').value)||0)),offset}})}
function persist(){if(!ready||restoring||storageBlocked)return;try{library.draft=snapshot();writeLibrary(localStorage,library);by('draft-status').textContent='Committed draft saved locally.'}catch(e){by('draft-status').textContent='Draft not saved.';status('library-status','Draft could not be saved: '+e.message,true)}}
const modelState=d=>({name:d.name,positions:d.positions,octave:d.octave,tonic:d.tonic,spelling:d.spelling})
function updateHistory(){by('undo-model').disabled=!undo.length;by('redo-model').disabled=!redo.length}
function commit(next,{rebuild=true,record=true}={}){
 stopAudio();model=next;selected=null
 by('custom-name').value=model.name;by('custom-span').value=model.circle_ready?'octave':'open'
 const nextDoc=snapshot()
 if(record&&lastDoc&&JSON.stringify(modelState(nextDoc))!==JSON.stringify(modelState(lastDoc))){undo.push(lastDoc);if(undo.length>60)undo.shift();redo=[]}
 lastDoc=nextDoc;updateHistory()
 by('custom-positions').value=pitches(model).map(round).join(' ')
 by('custom-title').textContent=model.name
 by('custom-summary').textContent=model.notes_count+' pitches · '+(model.circle_ready?'Octave-repeating':'Open span')+' · '+fmt(model.intervals_cents.reduce((a,b)=>a+b,0))+'¢'
 by('custom-steps').textContent='Intervals: '+model.intervals_cents.map(fmt).join(' · ')+'¢'
 by('custom-wheel').innerHTML=wheel(model,tonic,spelling,'Major')
 keyboard.update(model,tonic,spelling)
 status('editor-status','Model updated. Pitch values are not snapped to semitones.')
 if(rebuild)renderEditors()
 renderRanking();persist();by('export-scl').disabled=!model.circle_ready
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
for(const id of ['custom-name','custom-positions','custom-span'])by(id).addEventListener('input',()=>{by('draft-status').textContent='Unapplied input — select Update scale to save.'})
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
 const alternatives=by('alternative-references').checked&&model.circle_ready
 by('alternative-references').disabled=!model.circle_ready
 ranked=alternatives?rankReferenceCandidates(referenceCandidates(model),all):rankMatches(model,all)
 const tied=ranked.filter(r=>Math.abs(r.distance-(ranked[0]?.distance??Infinity))<.005).length
 by('match-ambiguity').textContent=ranked.length?'Best-score group: '+tied+' candidate'+(tied===1?'':'s')+' within 0.005¢ of the minimum. '+(alternatives?'All input rotations tested; best rotation is shown per model. ':'Fixed input reference. ')+'Scores are numerical distances, not confidence probabilities.':''
 renderMatchMap(ranked.slice(0,10))
 status('match-status',ranked.length?'Compared against '+ranked.length+' compatible models. Showing the 10 closest; '+(all.length-ranked.length)+' incompatible span classifications excluded.':'No compatible documented models.')
 by('custom-ranking').replaceChildren(...ranked.slice(0,10).map(({model:m,distance:d,referenceDegree},i)=>{
  const head=group('custom-match-head',node('strong',(i+1)+'. '+m.name),node('span',distanceText(d),'custom-distance'))
  const details=node('small',[m.location,m.tradition,m.variant].filter(Boolean).join(' · '))
  const evidence=node('small',m.audit_status||'Built-in theoretical reference')
  const card=group('custom-match-card',head,details,evidence,node('small',referenceDegree===undefined?'Fixed input reference':'Input reference: pitch '+(referenceDegree+1)),group('workbench-actions',button('Compare',()=>select(m)),link('Open documented model','./?model='+encodeURIComponent(m.id)),link('Geographical matches','network.html?model='+encodeURIComponent(m.id))))
  card.dataset.match=m.id;return card
 }))
}
function select(m){
 stopAudio();selected=m
 for(const card of by('custom-ranking').children)card.classList.toggle('chosen',card.dataset.match===m.id)
 by('custom-comparison').hidden=false
 by('comparison-title').textContent=model.name+' vs '+m.name
 const match=ranked.find(r=>r.model.id===m.id),reference=match?.referenceModel||model
 by('comparison-title').textContent=model.name+' vs '+m.name+(match?.referenceDegree?' · input reference pitch '+(match.referenceDegree+1):'')
 by('custom-comparison-wheel').innerHTML=wheel(reference,tonic,spelling,'Major',m)
 by('custom-analysis').innerHTML=renderAnalysis(reference,m,model.name)
 by('custom-comparison').scrollIntoView({block:'nearest'})
}
async function play(kind,note){
 stopMic()
 if(playing&&voice===kind){stopAudio();return}
 keyboard.stop();voice=kind;comparisonAudition=Boolean(note?.comparison)
 try{await audio.startPlan({primary:kind==='note'&&note?.layer===0&&note?.comparison?(ranked.find(r=>r.model.id===selected?.id)?.referenceModel||model):model,secondary:selected,tonic,mode:kind,note})}catch(e){status('editor-status','Audio could not start. Tap Play to retry.',true)}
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
  play('note',{layer,index,comparison:root.id==='custom-comparison-wheel'})
 }
 root.onclick=audition
 root.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();audition(e)}}
}
by('micro-keys').addEventListener('pointerdown',stopMic,true)
document.addEventListener('keydown',e=>{if(by('micro-keyboard').open&&by('micro-keyboard').contains(document.activeElement)&&!e.ctrlKey&&!e.metaKey&&!e.altKey)stopMic()},true)
window.addEventListener('pagehide',()=>{stopMic();stopAudio()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopMic();stopAudio()}})
by('alternative-references').onchange=()=>{stopAudio();selected=null;renderRanking()}
function restore(doc,{record=true}={}){
 const d=validateDocument(doc);restoring=true
 try{
  stopMic();tonic=d.tonic;spelling=d.spelling;captured=[...d.readings];referenceIndex=d.referenceIndex
  const settings=d.measurement||{octave:false,tolerance:8,offset:0}
  by('measure-span').value=settings.octave?'octave':'open';by('measure-reference-wrap').hidden=!settings.octave
  by('merge-tolerance').value=String(settings.tolerance);offset=settings.offset;showCalibration();renderCaptured()
  commit(modelFromDocument(d),{record})
 }finally{restoring=false}
 persist()
}
function restorePitchEdit(doc){restore({...snapshot(),...modelState(doc)},{record:false})}
by('undo-model').onclick=()=>{if(!undo.length)return;redo.push(snapshot());restorePitchEdit(undo.pop());updateHistory()}
by('redo-model').onclick=()=>{if(!redo.length)return;undo.push(snapshot());restorePitchEdit(redo.pop());updateHistory()}
function renderLibrary(){
 const list=by('saved-models')
 list.replaceChildren(...library.saved.map(item=>group('saved-scale',node('strong',item.doc.name),node('small',item.doc.positions.length+' pitches · '+(item.doc.octave?'Octave':'Open span')),button('Open',()=>restore(item.doc)),button('Remove',()=>{if(!confirm('Remove this saved scale?'))return;library.saved=library.saved.filter(s=>s.id!==item.id);persist();renderLibrary()}))))
 if(!library.saved.length)list.append(node('p','No saved scales yet.','research-note'))
}
by('save-model').onclick=()=>{if(storageBlocked){status('library-status','Local collection is unreadable; export a JSON backup before clearing site data.',true);return}if(!apply())return;if(library.saved.length>=100){status('library-status','Collection limit is 100; export or remove an entry.',true);return}try{const entry={id:crypto.randomUUID?.()||String(Date.now()),doc:snapshot()},next={draft:entry.doc,saved:[...library.saved,entry]};writeLibrary(localStorage,next);library=next;renderLibrary();status('library-status','Saved on this browser.')}catch(e){status('library-status','Could not save: '+e.message,true)}}
by('share-model').onclick=async()=>{if(!apply())return;const url=new URL(shareURL(snapshot(),location.href));try{await navigator.clipboard.writeText(url.href);status('library-status','Share link copied (no measured frequencies).')}catch{const input=node('input');input.readOnly=true;input.value=url.href;by('library-status').replaceChildren(node('span','Copy this link: '),input);input.select()}}
for(const format of ['json','csv','scl'])by('export-'+format).onclick=()=>{if(!apply())return;try{const data=exportScale(snapshot(),format),url=URL.createObjectURL(new Blob([data],{type:format==='json'?'application/json':'text/plain'})),a=link('Download',url);a.download='atlas-tuning.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){status('library-status',e.message,true)}}
by('import-scale').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>262144)throw Error('File exceeds the 256 KiB tuning limit.');const doc=importScale(await file.text(),file.name.split('.').at(-1).toLowerCase());restore(doc);status('library-status','Imported '+doc.name)}catch(e){status('library-status','Import rejected: '+e.message,true)}finally{e.target.value=''}}
renderCaptured();commit(model,{record:false});renderLibrary()
let restoredShare=false
if(shared!==null){
 try{
  if(shared.length>8192)throw Error('Share link too large')
  restore({...JSON.parse(shared),readings:[],referenceIndex:0,measurement:null},{record:false})
  restoredShare=true
 }catch(e){
  if(library.draft)restore(library.draft,{record:false})
  status('library-status','Invalid share link: '+e.message+'. Previous local draft retained.',true)
 }
 history.replaceState(null,'',location.pathname)
}else if(library.draft){
 restore(library.draft,{record:false})
 if(!params.has('model'))status('library-status','Recovered the previous local draft.')
}
ready=true
if((shared===null&&!params.has('model'))||restoredShare)persist()
// Same-document fragment navigation must also work without a page reload.
window.addEventListener('hashchange',()=>{
 const raw=shareInput(location.href);if(raw===null)return
 try{if(raw.length>8192)throw Error('Share link too large');restore({...JSON.parse(raw),readings:[],referenceIndex:0,measurement:null});status('library-status','Shared scale opened.')}
 catch(e){status('library-status','Invalid share link: '+e.message+'. Previous local draft retained.',true)}
 history.replaceState(null,'',location.pathname)
})
fetch('catalog.json').then(r=>{if(!r.ok)throw Error('Catalog unavailable');return r.json()}).then(c=>{
 const report=validateCatalog(c,modes),invalid=new Set(report.invalid);all=[...c.scales,...modes].filter(m=>!invalid.has(m.id));regions=c.regions;catalogLoaded=true
 const seed=shared===null&&all.find(m=>m.id===params.get('model'))
 if(seed){try{const d=Number(params.get('degree')),rotation=Number.isInteger(d)&&d>=0&&d<seed.notes_count?d:0;const t=Number(params.get('tonic'));tonic=Number.isFinite(t)?rotateTonic(t,0):0;spelling=params.get('spelling')==='Flats'?'Flats':'Sharps';const next=customModel(pitches(rotateModel(seed,rotation)),{octave:seed.circle_ready,name:seed.name+' (custom copy)'});by('custom-name').value=next.name;by('custom-span').value=next.circle_ready?'octave':'open';commit(next);undo=[];redo=[];updateHistory();history.replaceState(null,'',location.pathname);return}catch{status('editor-status','This catalog model exceeds editor limits; the existing draft is retained.',true)}}
 if(shared===null&&params.has('model')&&!seed)status('editor-status','Catalog model not found; the existing draft is retained.',true)
 renderRanking()
}).catch(()=>status('match-status','Catalog unavailable. You can still create and play your own model.',true))
