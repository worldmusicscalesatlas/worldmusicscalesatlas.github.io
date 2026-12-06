import {customModel} from './workbench-core.js'
import {pitches} from './research.js'
export const STORAGE_KEY='world-atlas-workbench-v1'
export function documentFor(model,{tonic=0,spelling='Sharps',readings=[],referenceIndex=0,measurement=null}={}){
 return validateDocument({schema:1,name:model.name,octave:model.circle_ready,positions:pitches(model),tonic,spelling,readings,referenceIndex,measurement})
}
export function validateDocument(doc){
 if(!doc||doc.schema!==1||typeof doc.octave!=='boolean'||typeof doc.name!=='string')throw Error('Unsupported Atlas tuning document.')
 const model=customModel(doc.positions,{octave:doc.octave,name:doc.name})
 const tonic=doc.tonic??0,spelling=doc.spelling??'Sharps',readings=doc.readings??[],referenceIndex=doc.referenceIndex??0
 if(!Number.isFinite(tonic)||tonic<0||tonic>=12||!['Sharps','Flats'].includes(spelling))throw Error('Invalid playback reference.')
 if(!Array.isArray(readings)||readings.length>48||readings.some(h=>!Number.isFinite(h)||h<=0||h>20000))throw Error('Invalid captured frequencies.')
 if(!Number.isInteger(referenceIndex)||referenceIndex< -1||referenceIndex>=Math.max(1,readings.length))throw Error('Invalid measured reference.')
 const m=doc.measurement
 let measurement=null
 if(m!=null){
  if(typeof m.octave!=='boolean'||!Number.isFinite(m.tolerance)||m.tolerance<0||m.tolerance>25||!Number.isFinite(m.offset)||Math.abs(m.offset)>50)throw Error('Invalid measurement settings.')
  measurement={octave:m.octave,tolerance:m.tolerance,offset:m.offset}
 }
 return {schema:1,name:model.name,octave:model.circle_ready,positions:pitches(model),tonic,spelling,readings:[...readings],referenceIndex,measurement}
}
export const modelFromDocument=doc=>{const d=validateDocument(doc);return customModel(d.positions,{octave:d.octave,name:d.name})}
export function exportScale(doc,format){
 const d=validateDocument(doc)
 if(format==='json')return JSON.stringify(d,null,2)+'\n'
 if(format==='csv')return 'position_cents,octave_repeating\n'+d.positions.map(p=>p+','+d.octave).join('\n')+'\n'
 if(format==='scl'){
  if(!d.octave)throw Error('Scala export is restricted to octave-repeating models; use JSON or CSV for open spans.')
  return '! World Music Scales Atlas\n'+d.name.replace(/[\r\n!]/g,' ')+'\n'+d.positions.length+'\n!\n'+[...d.positions.slice(1),1200].map(p=>p.toFixed(9)).join('\n')+'\n'
 }
 throw Error('Unsupported export format.')
}
export function importScale(text,format){
 if(typeof text!=='string'||text.length>262144)throw Error('File exceeds the 256 KiB tuning limit.')
 text=text.replace(/^\uFEFF/,'')
 if(format==='json')return validateDocument(JSON.parse(text))
 if(format==='csv'){
  const lines=text.trim().split(/\r?\n/)
  if(lines.shift()!=='position_cents,octave_repeating')throw Error('Use the Atlas CSV header position_cents,octave_repeating.')
  const rows=lines.map(s=>s.split(','))
  if(!rows.length||rows.some(r=>r.length!==2||!r[0].trim()||!['true','false'].includes(r[1])||r[1]!==rows[0][1]))throw Error('Invalid CSV rows or mixed span classification.')
  return documentFor(customModel(rows.map(r=>Number(r[0])),{octave:rows[0][1]==='true',name:'Imported CSV'}))
 }
 if(format==='scl'){
  const lines=text.split(/\r?\n/).map(s=>s.split('!')[0].trim()).filter(Boolean),name=lines.shift(),count=Number(lines.shift())
  if(!name||!Number.isInteger(count)||count<2||count>12||lines.length!==count)throw Error('Expected 2–12 Scala pitches and a matching count.')
  const p=lines.map(s=>{
   const token=s.split(/\s+/)[0]
   if(/^\d+\.\d*$|^\.\d+$/.test(token))return Number(token)
   if(!/^\d+(?:\/\d+)?$/.test(token))throw Error('Invalid Scala pitch.')
   const [a,b=1]=token.split('/').map(Number)
   if(a<=0||b<=0)throw Error('Invalid Scala ratio.')
   return 1200*Math.log2(a/b)
  })
  if(Math.abs(p.at(-1)-1200)>1e-6)throw Error('Non-octave Scala periods are not supported; use an explicit open-span JSON/CSV model.')
  return documentFor(customModel([0,...p.slice(0,-1)],{name,octave:true}))
 }
 throw Error('Select a .scl, .csv or .json file.')
}
export function readLibrary(storage){
 const raw=storage.getItem(STORAGE_KEY)
 if(raw===null)return {draft:null,saved:[]}
 const data=JSON.parse(raw)
 if(!data||!Array.isArray(data.saved)||data.saved.length>100)throw Error('Invalid local collection.')
 return {draft:data.draft?validateDocument(data.draft):null,saved:data.saved.map(s=>({id:String(s.id),doc:validateDocument(s.doc)}))}
}
export function writeLibrary(storage,library){storage.setItem(STORAGE_KEY,JSON.stringify(library))}
export function referenceAfterRemoval(reference,removed,length){
 return !length||reference===removed?-1:reference>removed?reference-1:reference
}
export function encodeShare(doc){const json=JSON.stringify(validateDocument({...doc,readings:[],referenceIndex:0,measurement:null}));return encodeURIComponent(json)}

// A fragment is not part of an HTTP request. Explicitly shared documents
// contain the pitch model and playback settings, not captured frequencies.
export function shareURL(doc,base){
 const d=validateDocument(doc),url=new URL(base)
 url.search='';url.hash=new URLSearchParams({scale:JSON.stringify({...d,readings:[],referenceIndex:0,measurement:null})}).toString()
 return url.href
}
export function shareInput(url){
 const u=new URL(url)
 const fragment=new URLSearchParams(u.hash.slice(1))
 return fragment.has('scale')?fragment.get('scale'):u.searchParams.get('scale')
}
